-- WhatsApp (Baileys) capture source.
-- The original inline check on inbox_items.source was auto-named
-- inbox_items_source_check and kept that name after the table rename to
-- captures, so drop both possible names before re-adding it.
alter table public.captures drop constraint if exists inbox_items_source_check;
alter table public.captures drop constraint if exists captures_source_check;
alter table public.captures
  add constraint captures_source_check
  check (source in ('text', 'share_target', 'image', 'audio', 'whatsapp'));
