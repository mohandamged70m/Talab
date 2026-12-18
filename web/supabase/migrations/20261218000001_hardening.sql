-- Talab hardening: fix the recursive RLS helper, enforce one owned Business
-- per Clerk user, and add the indexes the board/customer/summary queries need.
-- Apply after 20261215000002_atomicity.sql (`supabase db push` applies all).

-- ---------------------------------------------------------------- RLS helper
-- The original helper was SECURITY INVOKER and selected from public.members,
-- while members_select itself calls the helper: PostgreSQL raises
-- "infinite recursion detected in policy for relation members" for anon/JWT
-- roles. SECURITY DEFINER (with a pinned search_path) lets the helper read
-- membership rows without re-entering RLS.
create or replace function public.my_business_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select business_id from public.members
  where user_id = (auth.jwt() ->> 'sub')
$$;

revoke all on function public.my_business_ids() from public;
grant execute on function public.my_business_ids() to anon, authenticated, service_role;

-- ------------------------------------------------------- one owned business
-- The MVP session model resolves exactly one Business per user (session.ts
-- takes the first membership). Helpers may still belong to several businesses,
-- so only owner rows are constrained.
create unique index if not exists members_one_owner_business
  on public.members (user_id)
  where role = 'owner';

-- -------------------------------------------------------------------- indexes
-- Session resolution: members by Clerk user id (PK starts with business_id).
create index if not exists members_user_idx
  on public.members (user_id);

-- Board without a status filter + daily summary day range.
create index if not exists orders_business_created_idx
  on public.orders (business_id, created_at desc);

-- Customer detail history and customer-id IN (...) lookups.
create index if not exists orders_customer_idx
  on public.orders (customer_id)
  where customer_id is not null;

-- Customer list ordering.
create index if not exists customers_business_created_idx
  on public.customers (business_id, created_at desc);

-- Retention cron: confirmed rows with media, and stale drafts/discarded rows.
create index if not exists inbox_items_media_status_idx
  on public.inbox_items (status, confirmed_at, created_at)
  where media_path is not null;
