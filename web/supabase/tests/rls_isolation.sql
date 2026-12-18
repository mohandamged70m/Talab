-- Cross-seller RLS isolation test for the v2 sellers schema.
-- Run in the Supabase SQL editor on a project with 20261218000002 applied.
-- Everything runs inside a transaction and is rolled back; no test data stays.
--
-- Simulates a Clerk-JWT caller through PostgREST's `authenticated` role and
-- `request.jwt.claims` (what auth.jwt() reads). Expect every SELECT to return
-- only Seller A's rows; the write below must be rejected by RLS.

begin;

insert into public.sellers (id, clerk_user_id, name) values
  ('11111111-1111-1111-1111-111111111111', 'test_user_a', 'Seller A'),
  ('22222222-2222-2222-2222-222222222222', 'test_user_b', 'Seller B');

insert into public.customers (seller_id, name, phone_e164) values
  ('11111111-1111-1111-1111-111111111111', 'A customer', '+201000000001'),
  ('22222222-2222-2222-2222-222222222222', 'B customer', '+201000000002');

insert into public.captures (seller_id, source, raw_text) values
  ('11111111-1111-1111-1111-111111111111', 'text', 'order for A'),
  ('22222222-2222-2222-2222-222222222222', 'text', 'order for B');

insert into public.orders (seller_id, customer_id, source_capture_id)
select '11111111-1111-1111-1111-111111111111', c.id, cap.id
from public.customers c, public.captures cap
where c.seller_id = '11111111-1111-1111-1111-111111111111'
  and cap.seller_id = '11111111-1111-1111-1111-111111111111';

insert into public.order_items (order_id, seller_id, name, quantity, unit_price)
select o.id, o.seller_id, 'abaya', 2, 250
from public.orders o
where o.seller_id = '11111111-1111-1111-1111-111111111111';

insert into public.order_status_history (order_id, seller_id, from_status, to_status, actor_id)
select o.id, o.seller_id, null, 'new', 'test_user_a'
from public.orders o
where o.seller_id = '11111111-1111-1111-1111-111111111111';

insert into public.usage_counters (seller_id, month, ai_calls, orders_created)
values ('11111111-1111-1111-1111-111111111111', '2026-12', 1, 1);

-- Act as Seller A (Clerk JWT sub -> auth.jwt() ->> 'sub').
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"test_user_a","role":"authenticated"}', true);

-- Each count must be 1 (only Seller A's row), never 2.
select 'sellers' as tbl, count(*) from public.sellers
union all select 'customers', count(*) from public.customers
union all select 'captures', count(*) from public.captures
union all select 'orders', count(*) from public.orders
union all select 'order_items', count(*) from public.order_items
union all select 'order_status_history', count(*) from public.order_status_history
union all select 'usage_counters', count(*) from public.usage_counters
union all select 'order_totals', count(*) from public.order_totals
union all select 'customer_stats', count(*) from public.customer_stats
union all select 'daily_order_stats', count(*) from public.daily_order_stats
union all select 'daily_item_sales', count(*) from public.daily_item_sales;

-- Totals view must show Seller A's order total: 2 * 250 + 0 delivery = 500.
select order_id, items_subtotal, total from public.order_totals;

-- Cross-seller write must be rejected by the RLS WITH CHECK clause.
do $$
begin
  begin
    insert into public.customers (seller_id, name, phone_e164)
    values ('22222222-2222-2222-2222-222222222222', 'Sneaky', '+201000000009');
    raise exception 'RLS write check failed: inserted a row for another seller';
  exception when insufficient_privilege then
    null; -- expected: new row violates row-level security policy
  end;
end $$;

-- Seller B's rows are invisible even when explicitly filtered by id.
select count(*) as seller_b_customers_visible
from public.customers
where seller_id = '22222222-2222-2222-2222-222222222222'; -- must be 0

reset role;
rollback;
