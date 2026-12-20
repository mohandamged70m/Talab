-- WhatsApp (Baileys) worker connection state.
--
-- The worker holds the WhatsApp Web socket (ADR-0004) and reports its state
-- through POST /api/ingest/whatsapp/status. The seller's UI reads this row to
-- show whether WhatsApp is connected. One row per Seller: the pilot number
-- maps to exactly one Seller (WHATSAPP_SELLER_ID).
--
-- `last_seen_at` is a heartbeat, not a user action: the UI treats a
-- 'connected' row whose heartbeat is older than a couple of minutes as stale
-- (the worker process died or lost the socket) even if no close event arrived.

begin;

create table public.whatsapp_connections (
  seller_id uuid primary key references public.sellers(id) on delete cascade,
  status text not null default 'disconnected',
  phone_e164 text,
  connected_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint whatsapp_connections_status_check
    check (status in ('disconnected', 'qr_pending', 'connected', 'logged_out')),
  constraint whatsapp_connections_phone_check
    check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$')
);

create trigger whatsapp_connections_set_updated_at
  before update on public.whatsapp_connections
  for each row execute function public.set_updated_at();

alter table public.whatsapp_connections enable row level security;

-- Same wall as every tenant table: a Clerk user sees only their own Seller.
create policy whatsapp_connections_seller_all on public.whatsapp_connections
  for all
  using (seller_id = (select public.my_seller_id()))
  with check (seller_id = (select public.my_seller_id()));

grant select, insert, update, delete on public.whatsapp_connections
to anon, authenticated, service_role;

commit;
