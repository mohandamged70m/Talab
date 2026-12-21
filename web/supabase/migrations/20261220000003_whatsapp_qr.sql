-- Show the WhatsApp linking QR in the seller's UI.
--
-- Baileys rotates the linking QR every ~20 seconds while the device is not
-- registered. The worker now reports the current QR with its status POST
-- (qr_pending), so /whatsapp can render it instead of asking the seller to
-- read it from the worker logs. The column is cleared on every non-qr_pending
-- report, and the row's last_seen_at heartbeat already lets the UI hide a QR
-- that stopped rotating.
--
-- Written idempotently: some environments already carry qr_code.

begin;

alter table public.whatsapp_connections
  add column if not exists qr_code text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'whatsapp_connections_qr_code_check'
  ) then
    alter table public.whatsapp_connections
      add constraint whatsapp_connections_qr_code_check
      check (qr_code is null or char_length(qr_code) between 8 and 2048);
  end if;
end $$;

comment on column public.whatsapp_connections.qr_code is
  'Latest Baileys linking QR string; only set while status = qr_pending.';

commit;
