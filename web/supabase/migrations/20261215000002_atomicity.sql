-- Talab hardening (post-MVP): atomic counters + one Order per Draft.
-- Apply after 20261215000001_init.sql (`supabase db push` applies both).

-- Exactly one confirmed Order per Inbox Item: a double-tap / concurrent
-- confirm can no longer create duplicate orders (the app maps the unique
-- violation to "already confirmed").
create unique index if not exists orders_source_inbox_unique
  on public.orders (source_inbox_id)
  where source_inbox_id is not null;

-- Drafts are listed newest-first on /inbox.
create index if not exists inbox_items_business_status_created_idx
  on public.inbox_items (business_id, status, created_at desc);

-- Atomic usage increment: read-then-upsert in the app loses counts under
-- concurrency; ON CONFLICT DO UPDATE makes the increment race-free.
create or replace function public.increment_usage(
  p_business_id uuid,
  p_month text,
  p_ai_calls integer default 0,
  p_orders_created integer default 0
)
returns void
language plpgsql
as $$
begin
  insert into public.usage_counters (business_id, month, ai_calls, orders_created)
  values (p_business_id, p_month, greatest(p_ai_calls, 0), greatest(p_orders_created, 0))
  on conflict (business_id, month) do update
    set ai_calls = public.usage_counters.ai_calls + greatest(p_ai_calls, 0),
        orders_created = public.usage_counters.orders_created + greatest(p_orders_created, 0);
end;
$$;
