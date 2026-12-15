-- Talab MVP initial schema (ticket 01). Source: docs/planning/data-model.md.
-- Apply with: supabase db push  (or paste into the Supabase SQL editor).
-- Tenancy: every table carries business_id; RLS restricts rows to members
-- of that Business. Clerk JWT (template "supabase") carries sub = Clerk user id.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- businesses
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null,                       -- Clerk user id
  clerk_org_id text unique,                     -- Clerk organization id (OQ3)
  name text not null,
  language text not null default 'ar' check (language in ('ar','en')),
  currency text not null default 'EGP',
  message_templates jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id text not null,                        -- Clerk user id
  role text not null check (role in ('owner','helper')),
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);

-- ----------------------------------------------------------------- customers
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text,
  phone_e164 text not null,                     -- normalized +20... (match key)
  default_address text,
  notes text,
  created_at timestamptz not null default now(),
  unique (business_id, phone_e164)
);

-- ---------------------------------------------------------------- inbox_items
create table if not exists public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  source text not null check (source in ('text','share_target','image','audio')),
  raw_text text,                                -- kept after media deletion (OQ7)
  media_path text,                              -- private Storage object (deleted day 7, OQ5)
  ai_result jsonb,
  status text not null default 'draft' check (status in ('draft','confirmed','discarded')),
  confirmed_at timestamptz,                     -- retention clock starts here (OQ5)
  created_at timestamptz not null default now()
);

-- -------------------------------------------------------------------- orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  customer_id uuid references public.customers(id),
  status text not null default 'new'
    check (status in ('new','preparing','shipped','delivered','cancelled')),
  address text,
  delivery_fee numeric(12,2),
  total numeric(12,2),                          -- nullable/Owner-entered in MVP (OQ9)
  payment_method text,                          -- record only in MVP (OQ10)
  notes text,
  source_inbox_id uuid references public.inbox_items(id),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid,                              -- P1 catalog; null in MVP
  name text not null,
  quantity integer not null default 1 check (quantity > 0),
  unit_price numeric(12,2),
  variant text
);

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status text,
  to_status text not null,
  actor_id text not null,                       -- Clerk user id
  created_at timestamptz not null default now()
);

create table if not exists public.usage_counters (
  business_id uuid not null references public.businesses(id) on delete cascade,
  month text not null,                          -- 'YYYY-MM'
  ai_calls integer not null default 0,
  orders_created integer not null default 0,
  primary key (business_id, month)
);

create index if not exists orders_business_status_created_idx
  on public.orders (business_id, status, created_at desc);
create index if not exists inbox_items_business_status_idx
  on public.inbox_items (business_id, status);
create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);

-- ----------------------------------------------------------------------- RLS
-- Helper: businesses the caller (Clerk user id in JWT sub) belongs to.
create or replace function public.my_business_ids()
returns setof uuid
language sql
stable
as $$
  select business_id from public.members
  where user_id = (auth.jwt() ->> 'sub')
$$;

alter table public.businesses    enable row level security;
alter table public.members       enable row level security;
alter table public.customers     enable row level security;
alter table public.inbox_items   enable row level security;
alter table public.orders        enable row level security;
alter table public.order_items   enable row level security;
alter table public.order_events  enable row level security;
alter table public.usage_counters enable row level security;

-- businesses: visible to their members
drop policy if exists businesses_member_select on public.businesses;
create policy businesses_member_select on public.businesses
  for select using (id in (select public.my_business_ids()));

-- members: a member can see membership rows of their own businesses
drop policy if exists members_select on public.members;
create policy members_select on public.members
  for select using (business_id in (select public.my_business_ids()));

-- business-scoped tables: full access for members of that business.
-- (Writes normally go through the server with the service role + app checks;
--  these policies are the second wall for anon+JWT access — ADR-0003.)
do $$
declare
  t text;
begin
  foreach t in array array['customers','inbox_items','orders','usage_counters'] loop
    execute format('drop policy if exists %I_member_all on public.%I;', t, t);
    execute format(
      'create policy %I_member_all on public.%I for all '
      || 'using (business_id in (select public.my_business_ids())) '
      || 'with check (business_id in (select public.my_business_ids()));',
      t, t);
  end loop;
end $$;

-- order_items / order_events: scoped via their parent order's business
drop policy if exists order_items_member_all on public.order_items;
create policy order_items_member_all on public.order_items
  for all
  using (order_id in (select id from public.orders where business_id in (select public.my_business_ids())))
  with check (order_id in (select id from public.orders where business_id in (select public.my_business_ids())));

drop policy if exists order_events_member_all on public.order_events;
create policy order_events_member_all on public.order_events
  for all
  using (order_id in (select id from public.orders where business_id in (select public.my_business_ids())))
  with check (order_id in (select id from public.orders where business_id in (select public.my_business_ids())));

-- Private media bucket (screenshots/voice notes). Signed URLs only.
insert into storage.buckets (id, name, public)
values ('inbox-media', 'inbox-media', false)
on conflict (id) do nothing;
