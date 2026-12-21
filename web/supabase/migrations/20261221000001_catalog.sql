-- Talab v3: product catalog.
-- Apply after the whatsapp migrations. Seller-scoped like every tenant table.
--
-- products holds a Seller's catalog: a name, optional aliases the AI/owner may
-- type ("تيشرت" vs "t-shirt"), and one unit price. The review form matches
-- extracted item names against this catalog to prefill line prices; totals
-- still come from order_items.unit_price + delivery_fee via order_totals.

begin;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete cascade,
  name text not null,
  aliases text[] not null default '{}',
  price numeric not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_name_check check (char_length(btrim(name)) between 1 and 120),
  constraint products_price_check check (price >= 0),
  constraint products_seller_name_key unique (seller_id, name)
);

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create index products_seller_active_idx
  on public.products (seller_id, active, name);

alter table public.products enable row level security;

-- Same shape as every v2 tenant table: the JWT-visible seller scope is the
-- second wall; the service-role data layer scopes explicitly by seller_id.
create policy products_seller_all on public.products
  for all
  to anon, authenticated
  using (seller_id = (select public.my_seller_id()))
  with check (seller_id = (select public.my_seller_id()));

grant select, insert, update, delete on public.products to anon, authenticated;
grant all on public.products to service_role;

commit;
