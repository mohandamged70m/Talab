-- Talab v2 migration preflight (READ-ONLY). Run on the current schema BEFORE
-- applying 20261218000002_v2_sellers.sql. Every block should be empty unless
-- noted; save the counts block as the "before" snapshot.

-- 1) Counts to compare after migration.
select 'businesses' as tbl, count(*) from public.businesses
union all select 'members', count(*) from public.members
union all select 'customers', count(*) from public.customers
union all select 'inbox_items', count(*) from public.inbox_items
union all select 'orders', count(*) from public.orders
union all select 'order_items', count(*) from public.order_items
union all select 'order_events', count(*) from public.order_events
union all select 'usage_counters', count(*) from public.usage_counters;

-- 2) Snapshot of financial facts that must survive migration.
select
  count(*) filter (where total is not null) as orders_with_total,
  coalesce(sum(total), 0) as sum_stored_totals,
  count(*) filter (where total is null and customer_id is not null) as unpriced_orders
from public.orders;

-- 3) Must be empty: one business per owner_id (sellers.clerk_user_id is unique;
--    any duplicate would abort the sellers insert).
select owner_id, count(*) as businesses
from public.businesses
group by owner_id
having count(*) > 1;

-- 4) Must be empty: customers whose phone is not valid E.164
--    (the new customers_phone_format_check would reject the migration).
select id, phone_e164
from public.customers
where phone_e164 !~ '^\+[1-9][0-9]{7,14}$';

-- 5) Must be empty: orders linked to a customer or capture in another business
--    (the new composite FKs would reject the migration).
select o.id, 'customer_other_business' as problem
from public.orders o
join public.customers c on c.id = o.customer_id
where c.business_id <> o.business_id
union all
select o.id, 'capture_other_business'
from public.orders o
join public.inbox_items i on i.id = o.source_inbox_id
where i.business_id <> o.business_id;

-- 6) Must be empty: confirmed captures without confirmed_at (migration
--    backfills it from created_at, this is informational).
select id, status, created_at
from public.inbox_items
where status = 'confirmed' and confirmed_at is null;

-- 7) Review list: legacy orders that already have some priced item. The
--    migration skips these when pushing total into unit prices; confirm the
--    computed total still matches the stored total.
select
  o.id, o.total,
  coalesce(sum(oi.quantity * coalesce(oi.unit_price, 0)), 0) as priced_items_sum,
  o.total - coalesce(sum(oi.quantity * coalesce(oi.unit_price, 0)), 0) as difference
from public.orders o
left join public.order_items oi on oi.order_id = o.id
where o.total is not null
group by o.id
having coalesce(sum(oi.quantity * coalesce(oi.unit_price, 0)), 0) > 0;

-- 8) Review list: orders where total < delivery_fee (migration clamps the
--    backfilled item subtotal at 0, so computed total = delivery_fee).
select id, total, delivery_fee
from public.orders
where total is not null and delivery_fee is not null and total < delivery_fee;

-- 9) Review list: order addresses that differ from the customer's stored
--    default address. Migration keeps the customer's existing address; only a
--    missing customer address is filled from the latest order.
select o.id, o.customer_id, o.address as order_address, c.default_address as customer_address
from public.orders o
join public.customers c on c.id = o.customer_id
where o.address is not null and c.default_address is not null
  and btrim(o.address) <> btrim(c.default_address);

-- 10) Orders with no customer (their address is preserved in notes).
select id, address
from public.orders
where customer_id is null and address is not null and btrim(address) <> '';

-- 11) Must be empty: legacy data that the new CHECK constraints would reject.
--     (The migration will abort; clean these rows or map them explicitly.)
select 'seller_name_or_settings' as problem, b.id::text as ref
from public.businesses b
where char_length(btrim(b.name)) not between 1 and 120
   or b.language not in ('ar', 'en')
   or b.currency !~ '^[A-Z]{3}$'
   or jsonb_typeof(b.message_templates) <> 'object'
union all
select 'order_item_blank_name', oi.id::text
from public.order_items oi
where char_length(btrim(oi.name)) = 0
union all
select 'history_bad_to_status', h.id::text
from public.order_events h
where h.to_status not in ('new', 'preparing', 'shipped', 'delivered', 'cancelled')
union all
select 'history_bad_from_status', h.id::text
from public.order_events h
where h.from_status is not null
  and h.from_status not in ('new', 'preparing', 'shipped', 'delivered', 'cancelled')
union all
select 'history_no_status_change', h.id::text
from public.order_events h
where h.from_status is not null and h.from_status = h.to_status;

-- 12) PostgreSQL version must be 15+ for column-list ON DELETE SET NULL.
select current_setting('server_version_num')::int as pg_version_num,
       current_setting('server_version') as pg_version;
