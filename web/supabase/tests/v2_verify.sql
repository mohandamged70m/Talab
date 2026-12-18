-- Talab v2 migration verification (READ-ONLY). Run AFTER applying
-- 20261218000002_v2_sellers.sql and compare with v2_preflight.sql output.
-- Every "must be 0/empty" check should be empty; counts should match preflight.

-- 1) Post-migration counts.
select 'sellers' as tbl, count(*) from public.sellers
union all select 'customers', count(*) from public.customers
union all select 'captures', count(*) from public.captures
union all select 'orders', count(*) from public.orders
union all select 'order_items', count(*) from public.order_items
union all select 'order_status_history', count(*) from public.order_status_history
union all select 'usage_counters', count(*) from public.usage_counters;

-- 2) Legacy status/field mapping.
select status, count(*) from public.captures group by status order by status;
select status, count(*) from public.orders group by status order by status;

-- 3) Old stored totals vs computed view totals (per order with a legacy total
--    is checked manually; this shows the per-seller sum).
select ot.seller_id, count(*) as orders, coalesce(sum(ot.total), 0) as computed_revenue
from public.order_totals ot
group by ot.seller_id;

-- 4) Must be empty: orders/items/history with mismatched seller or null seller
--    (composite FKs make these impossible; this is a belt-and-braces check).
select 'orders_seller_mismatch' as problem, count(*)
from public.orders o
where o.seller_id is null
having count(*) > 0
union all
select 'items_seller_mismatch', count(*)
from public.order_items oi
join public.orders o on o.id = oi.order_id
where oi.seller_id <> o.seller_id
having count(*) > 0
union all
select 'history_seller_mismatch', count(*)
from public.order_status_history h
join public.orders o on o.id = h.order_id
where h.seller_id <> o.seller_id
having count(*) > 0;

-- 5) Must be 0: unpriced line items (unit_price is NOT NULL now).
select count(*) as null_unit_price_items from public.order_items where unit_price is null;

-- 6) Must be empty: duplicate customer phones per seller.
select seller_id, phone_e164, count(*)
from public.customers
group by seller_id, phone_e164
having count(*) > 1;

-- 7) Must be 0: orders with a customer from another seller.
select count(*) as cross_seller_customer_orders
from public.orders o
join public.customers c on c.id = o.customer_id
where c.seller_id <> o.seller_id;

-- 8) Must be 0: duplicate orders per capture (one order per capture).
select source_capture_id, count(*)
from public.orders
where source_capture_id is not null
group by source_capture_id
having count(*) > 1;

-- 9) Verify customer stats (orders_count excludes cancelled, lifetime_value
--    equals sum of non-cancelled order totals).
select cs.customer_id, c.name, cs.orders_count, cs.lifetime_value
from public.customer_stats cs
join public.customers c on c.id = cs.customer_id
order by cs.lifetime_value desc;

-- 10) Must be empty: old tenancy objects are gone.
select table_name
from information_schema.tables
where table_schema = 'public' and table_name in ('businesses', 'members', 'inbox_items', 'order_events');

-- 11) RLS: every v2 table has RLS enabled and at least one policy.
select c.relname as table_name, c.relrowsecurity as rls_enabled, count(p.polname) as policies
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policy p on p.polrelid = c.oid
where n.nspname = 'public'
  and c.relname in ('sellers','customers','captures','orders','order_items','order_status_history','usage_counters')
group by c.relname, c.relrowsecurity
order by c.relname;
