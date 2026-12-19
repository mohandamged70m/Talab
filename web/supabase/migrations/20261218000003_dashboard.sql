begin;

-- Additive operational fields for the dashboard redesign.
-- No stored counters or duplicated totals: all dashboard numbers are derived
-- from orders/order_items/customers/captures + existing views.

alter table public.orders
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists paid_at timestamptz,
  add column if not exists delivery_date date;

alter table public.orders
  drop constraint if exists orders_payment_status_check;

alter table public.orders
  add constraint orders_payment_status_check
  check (payment_status in ('unpaid', 'paid'));

alter table public.customers
  add column if not exists tags text[] not null default '{}';

create index if not exists orders_seller_payment_idx
  on public.orders (seller_id, payment_status, paid_at);

create index if not exists orders_seller_delivery_date_idx
  on public.orders (seller_id, delivery_date)
  where delivery_date is not null;

create index if not exists captures_seller_status_created_idx
  on public.captures (seller_id, status, created_at desc);

commit;
