-- Talab v2: one source of truth per fact, seller-scoped RLS.
-- Apply after 20261218000001_hardening.sql.
--
-- Moves from Business/Member tenancy to one Seller row per Clerk user:
--   businesses + members      -> sellers (seller.id = old business.id for owners,
--                                so Storage paths and every id stay valid)
--   inbox_items               -> captures (status draft -> pending)
--   order_events              -> order_status_history (created_at -> changed_at)
--   orders.total              -> removed; totals come from order_totals view
--   orders.address            -> moved to customers.default_address
--   order_items.unit_price    -> backfilled from legacy orders.total, NOT NULL
--   every table                -> seller_id, composite FKs keep it consistent
--
-- This migration preserves existing rows. See docs/planning/v2-migration-plan.md
-- for preflight checks, backup, cutover, validation and rollback.

begin;

-- ---------------------------------------------------------------------------
-- 0. Shared trigger helper
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. sellers (replaces businesses + members)
-- ---------------------------------------------------------------------------
create table public.sellers (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text not null,
  clerk_org_id text,
  name text not null,
  language text not null default 'ar',
  currency text not null default 'EGP',
  message_templates jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sellers_clerk_user_id_key unique (clerk_user_id),
  constraint sellers_name_check check (char_length(btrim(name)) between 1 and 120),
  constraint sellers_language_check check (language in ('ar', 'en')),
  constraint sellers_currency_check check (currency ~ '^[A-Z]{3}$'),
  constraint sellers_message_templates_check check (jsonb_typeof(message_templates) = 'object')
);

create trigger sellers_set_updated_at
  before update on public.sellers
  for each row execute function public.set_updated_at();

-- Owners keep their old business UUID as the seller UUID. This keeps Storage
-- object paths (`<business_id>/<hash>-...`) and any bookmarked ids valid.
insert into public.sellers (
  id, clerk_user_id, clerk_org_id, name, language, currency, message_templates, created_at
)
select b.id, b.owner_id, b.clerk_org_id, b.name, b.language, b.currency, b.message_templates, b.created_at
from public.businesses b;

-- A Clerk user who was only a helper (no owned business) gets a seller row too
-- so every Clerk user has exactly one seller. Existing tenant data stays with
-- the business owner; helper-scoped access was P1 and unused in the MVP.
insert into public.sellers (clerk_user_id, name, language, currency, message_templates, created_at)
select distinct on (m.user_id)
  m.user_id, b.name, b.language, b.currency, b.message_templates, m.created_at
from public.members m
join public.businesses b on b.id = m.business_id
where not exists (select 1 from public.sellers s where s.clerk_user_id = m.user_id)
order by m.user_id, m.created_at;

-- ---------------------------------------------------------------------------
-- 2. customers
-- ---------------------------------------------------------------------------
alter table public.customers drop constraint customers_business_id_fkey;
alter table public.customers rename column business_id to seller_id;
alter table public.customers
  rename constraint customers_business_id_phone_e164_key to customers_seller_phone_key;
alter table public.customers
  add constraint customers_seller_id_fkey
  foreign key (seller_id) references public.sellers(id) on delete cascade;
-- Composite target for orders.customer_id + orders.seller_id (tenant-safe FK).
alter table public.customers
  add constraint customers_id_seller_unique unique (id, seller_id);
alter table public.customers
  add constraint customers_phone_format_check check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$');
alter table public.customers add column updated_at timestamptz not null default now();
create trigger customers_set_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

create index if not exists customers_seller_created_idx
  on public.customers (seller_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 3. captures (was inbox_items)
-- ---------------------------------------------------------------------------
alter table public.inbox_items rename to captures;
alter table public.captures drop constraint inbox_items_business_id_fkey;
alter table public.captures rename column business_id to seller_id;
alter table public.captures rename column ai_result to extraction;
alter table public.captures
  add constraint captures_seller_id_fkey
  foreign key (seller_id) references public.sellers(id) on delete cascade;
alter table public.captures
  add constraint captures_id_seller_unique unique (id, seller_id);

-- draft -> pending; old constraint must go before the value rewrite.
alter table public.captures drop constraint inbox_items_status_check;
alter table public.captures alter column status set default 'pending';
update public.captures set status = 'pending' where status = 'draft';
alter table public.captures
  add constraint captures_status_check check (status in ('pending', 'confirmed', 'discarded'));

update public.captures set confirmed_at = created_at
where status = 'confirmed' and confirmed_at is null;
alter table public.captures
  add constraint captures_confirmed_at_check check (status <> 'confirmed' or confirmed_at is not null);

drop index if exists public.inbox_items_business_status_idx;
drop index if exists public.inbox_items_business_status_created_idx;
drop index if exists public.inbox_items_media_status_idx;
create index captures_seller_status_created_idx
  on public.captures (seller_id, status, created_at desc);
create index captures_seller_created_idx
  on public.captures (seller_id, created_at desc);
create index captures_media_retention_idx
  on public.captures (status, confirmed_at, created_at)
  where media_path is not null;

-- ---------------------------------------------------------------------------
-- 4. orders
-- ---------------------------------------------------------------------------
alter table public.orders drop constraint orders_business_id_fkey;
alter table public.orders drop constraint orders_customer_id_fkey;
alter table public.orders drop constraint orders_source_inbox_id_fkey;
alter table public.orders rename column business_id to seller_id;
alter table public.orders rename column source_inbox_id to source_capture_id;
alter table public.orders
  add constraint orders_id_seller_unique unique (id, seller_id);

-- Address now lives only on customers: fill a missing customer address from
-- the latest order that had one before dropping orders.address.
update public.customers c
set default_address = src.address
from (
  select distinct on (customer_id) customer_id, address
  from public.orders
  where customer_id is not null and address is not null and btrim(address) <> ''
  order by customer_id, created_at desc, id desc
) src
where c.id = src.customer_id
  and (c.default_address is null or btrim(c.default_address) = '');

-- Orders without a customer (no phone) keep their address text in notes so
-- no fact is dropped.
update public.orders
set notes = case
  when notes is null or btrim(notes) = '' then 'Address: ' || btrim(address)
  else notes || E'\nAddress: ' || btrim(address)
end
where customer_id is null and address is not null and btrim(address) <> '';

-- Delivery fee: old NULL meant "not entered" -> 0, now NOT NULL.
update public.orders set delivery_fee = 0 where delivery_fee is null;
alter table public.orders alter column delivery_fee set default 0;
alter table public.orders alter column delivery_fee set not null;
alter table public.orders
  add constraint orders_delivery_fee_check check (delivery_fee >= 0);

alter table public.orders add column updated_at timestamptz not null default now();
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. order_items: seller_id + unit price backfill from legacy orders.total
-- ---------------------------------------------------------------------------
alter table public.order_items add column seller_id uuid;
update public.order_items oi
set seller_id = o.seller_id
from public.orders o
where o.id = oi.order_id;
alter table public.order_items alter column seller_id set not null;

alter table public.order_items drop constraint order_items_order_id_fkey;
alter table public.order_items
  add constraint order_items_order_fk
  foreign key (order_id, seller_id) references public.orders(id, seller_id) on delete cascade;
create index if not exists order_items_seller_idx on public.order_items (seller_id);

-- Legacy orders stored one manual total and no line prices. Push that total
-- (minus delivery fee) onto the first line so the computed view total equals
-- the old stored total. If the division does not land on whole cents, a
-- 1-qty adjustment line carries the remainder so the sum is exact.
do $$
declare
  r record;
  target numeric(12,2);
  already numeric(12,2);
  first_id uuid;
  first_qty integer;
  unit numeric(12,2);
  remainder numeric(12,2);
begin
  for r in
    select o.id, o.seller_id, o.total, o.delivery_fee
    from public.orders o
    where o.total is not null
    order by o.id
  loop
    select coalesce(sum(oi.quantity * coalesce(oi.unit_price, 0)), 0)::numeric(12,2)
      into already
      from public.order_items oi
      where oi.order_id = r.id;

    if already > 0 then
      continue;
    end if;

    target := greatest(coalesce(r.total, 0) - r.delivery_fee, 0)::numeric(12,2);

    select oi.id, oi.quantity
      into first_id, first_qty
      from public.order_items oi
      where oi.order_id = r.id
      order by oi.id
      limit 1;

    if first_id is null then
      if target > 0 then
        insert into public.order_items (order_id, seller_id, name, quantity, unit_price)
        values (r.id, r.seller_id, 'Legacy order total', 1, target);
      end if;
      continue;
    end if;

    unit := (floor((target / first_qty) * 100) / 100)::numeric(12,2);
    update public.order_items set unit_price = unit where id = first_id;
    remainder := (target - unit * first_qty)::numeric(12,2);
    if remainder > 0 then
      insert into public.order_items (order_id, seller_id, name, quantity, unit_price)
      values (r.id, r.seller_id, 'Legacy total adjustment', 1, remainder);
    end if;
  end loop;
end $$;

update public.order_items set unit_price = 0 where unit_price is null;
alter table public.order_items alter column unit_price set default 0;
alter table public.order_items alter column unit_price set not null;
alter table public.order_items
  add constraint order_items_unit_price_check check (unit_price >= 0);
alter table public.order_items
  add constraint order_items_name_check check (char_length(btrim(name)) > 0);

-- Totals and addresses are no longer stored on orders.
alter table public.orders drop column total;
alter table public.orders drop column address;

alter table public.orders
  add constraint orders_seller_id_fkey
  foreign key (seller_id) references public.sellers(id) on delete cascade;
-- A customer with orders cannot be deleted (RESTRICT) and must be in the same
-- seller. MATCH SIMPLE: customer_id NULL skips the check.
alter table public.orders
  add constraint orders_customer_fk
  foreign key (customer_id, seller_id) references public.customers(id, seller_id)
  on delete restrict;
-- Deleting a capture unlinks it from its order; it never deletes the order.
-- Column-list SET NULL requires PostgreSQL 15+ (all Supabase projects are).
alter table public.orders
  add constraint orders_source_capture_fk
  foreign key (source_capture_id, seller_id) references public.captures(id, seller_id)
  on delete set null (source_capture_id);

drop index if exists public.orders_business_status_created_idx;
drop index if exists public.orders_business_created_idx;
drop index if exists public.orders_customer_idx;
drop index if exists public.orders_source_inbox_unique;
create index orders_seller_status_created_idx
  on public.orders (seller_id, status, created_at desc);
create index orders_seller_created_idx
  on public.orders (seller_id, created_at desc);
create index orders_seller_customer_created_idx
  on public.orders (seller_id, customer_id, created_at desc)
  where customer_id is not null;
create unique index orders_source_capture_unique
  on public.orders (source_capture_id)
  where source_capture_id is not null;

-- ---------------------------------------------------------------------------
-- 6. order_status_history (was order_events)
-- ---------------------------------------------------------------------------
alter table public.order_events rename to order_status_history;
alter table public.order_status_history rename column created_at to changed_at;
alter table public.order_status_history add column seller_id uuid;
update public.order_status_history h
set seller_id = o.seller_id
from public.orders o
where o.id = h.order_id;
alter table public.order_status_history alter column seller_id set not null;

alter table public.order_status_history drop constraint order_events_order_id_fkey;
alter table public.order_status_history
  add constraint order_status_history_order_fk
  foreign key (order_id, seller_id) references public.orders(id, seller_id) on delete cascade;

alter table public.order_status_history
  add constraint order_status_history_to_status_check
  check (to_status in ('new', 'preparing', 'shipped', 'delivered', 'cancelled'));
alter table public.order_status_history
  add constraint order_status_history_from_status_check
  check (from_status is null or from_status in ('new', 'preparing', 'shipped', 'delivered', 'cancelled'));
alter table public.order_status_history
  add constraint order_status_history_change_check
  check (from_status is distinct from to_status);

drop index if exists public.order_events_order_idx;
create index order_status_history_order_changed_idx
  on public.order_status_history (order_id, changed_at);
create index order_status_history_seller_changed_idx
  on public.order_status_history (seller_id, changed_at desc);

-- ---------------------------------------------------------------------------
-- 7. usage_counters: seller-scoped, RPC updated
-- ---------------------------------------------------------------------------
drop function if exists public.increment_usage(uuid, text, integer, integer);
alter table public.usage_counters drop constraint usage_counters_business_id_fkey;
alter table public.usage_counters rename column business_id to seller_id;
alter table public.usage_counters
  add constraint usage_counters_seller_id_fkey
  foreign key (seller_id) references public.sellers(id) on delete cascade;

create function public.increment_usage(
  p_seller_id uuid,
  p_month text,
  p_ai_calls integer default 0,
  p_orders_created integer default 0
)
returns void
language plpgsql
set search_path = public
as $$
begin
  insert into public.usage_counters (seller_id, month, ai_calls, orders_created)
  values (p_seller_id, p_month, greatest(p_ai_calls, 0), greatest(p_orders_created, 0))
  on conflict (seller_id, month) do update
    set ai_calls = public.usage_counters.ai_calls + greatest(p_ai_calls, 0),
        orders_created = public.usage_counters.orders_created + greatest(p_orders_created, 0);
end;
$$;
revoke all on function public.increment_usage(uuid, text, integer, integer) from public;
grant execute on function public.increment_usage(uuid, text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- 8. Drop old tenancy tables/functions and install seller-scoped RLS
-- ---------------------------------------------------------------------------
drop policy if exists customers_member_all on public.customers;
drop policy if exists inbox_items_member_all on public.captures;
drop policy if exists orders_member_all on public.orders;
drop policy if exists usage_counters_member_all on public.usage_counters;
drop policy if exists order_items_member_all on public.order_items;
drop policy if exists order_events_member_all on public.order_status_history;
-- businesses/members are dropped below; drop their policies first because
-- they depend on my_business_ids() and would block dropping the function.
drop policy if exists businesses_member_select on public.businesses;
drop policy if exists members_select on public.members;

drop function if exists public.my_business_ids();
drop table public.members;
drop table public.businesses;

create or replace function public.my_seller_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.sellers
  where clerk_user_id = (auth.jwt() ->> 'sub')
$$;
revoke all on function public.my_seller_id() from public;
grant execute on function public.my_seller_id() to anon, authenticated, service_role;

alter table public.sellers enable row level security;
alter table public.customers enable row level security;
alter table public.captures enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.usage_counters enable row level security;

drop policy if exists sellers_own_all on public.sellers;
create policy sellers_own_all on public.sellers
  for all
  using (clerk_user_id = (select auth.jwt() ->> 'sub'))
  with check (clerk_user_id = (select auth.jwt() ->> 'sub'));

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'customers', 'captures', 'orders', 'order_items', 'order_status_history', 'usage_counters'
  ] loop
    execute format('drop policy if exists %I on public.%I;', tbl || '_seller_all', tbl);
    execute format(
      'create policy %I on public.%I for all '
      || 'using (seller_id = (select public.my_seller_id())) '
      || 'with check (seller_id = (select public.my_seller_id()));',
      tbl || '_seller_all', tbl);
  end loop;
end $$;

-- Service-role / SQL-editor access needs table privileges; RLS is the wall
-- for anon + Clerk-JWT access. Explicit grants keep behavior independent of
-- project-level default privileges.
grant select, insert, update, delete on
  public.sellers,
  public.customers,
  public.captures,
  public.orders,
  public.order_items,
  public.order_status_history,
  public.usage_counters
to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 9. Derived views (aggregates live here, never in stored columns)
-- ---------------------------------------------------------------------------
create or replace view public.order_totals
with (security_invoker = true) as
select
  o.id as order_id,
  o.seller_id,
  o.customer_id,
  o.status,
  o.created_at,
  o.delivery_fee,
  coalesce(sum(oi.quantity * oi.unit_price), 0)::numeric(12, 2) as items_subtotal,
  (coalesce(sum(oi.quantity * oi.unit_price), 0) + o.delivery_fee)::numeric(12, 2) as total
from public.orders o
left join public.order_items oi on oi.order_id = o.id
group by o.id;

create or replace view public.customer_stats
with (security_invoker = true) as
select
  c.id as customer_id,
  c.seller_id,
  count(o.id) filter (where o.status <> 'cancelled')::int as orders_count,
  coalesce(sum(ot.total) filter (where o.status <> 'cancelled'), 0)::numeric(12, 2) as lifetime_value,
  max(o.created_at) filter (where o.status <> 'cancelled') as last_order_at
from public.customers c
left join public.orders o
  on o.customer_id = c.id and o.seller_id = c.seller_id
left join public.order_totals ot
  on ot.order_id = o.id and ot.seller_id = c.seller_id
group by c.id;

create or replace view public.daily_order_stats
with (security_invoker = true) as
select
  o.seller_id,
  (o.created_at at time zone 'Africa/Cairo')::date as cairo_date,
  count(*)::int as orders_count,
  count(*) filter (where ot.total > 0)::int as revenue_orders_count,
  coalesce(sum(ot.total), 0)::numeric(12, 2) as revenue
from public.orders o
join public.order_totals ot on ot.order_id = o.id
where o.status <> 'cancelled'
group by o.seller_id, (o.created_at at time zone 'Africa/Cairo')::date;

create or replace view public.daily_item_sales
with (security_invoker = true) as
select
  o.seller_id,
  (o.created_at at time zone 'Africa/Cairo')::date as cairo_date,
  oi.name,
  sum(oi.quantity)::int as quantity_sold
from public.orders o
join public.order_items oi on oi.order_id = o.id
where o.status <> 'cancelled'
group by o.seller_id, (o.created_at at time zone 'Africa/Cairo')::date, oi.name;

grant select on
  public.order_totals,
  public.customer_stats,
  public.daily_order_stats,
  public.daily_item_sales
to anon, authenticated, service_role;

commit;
