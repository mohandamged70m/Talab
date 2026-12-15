# 03: Paste a message → Draft → confirmed Order (text only)

**What to build:** The Owner pastes a customer's WhatsApp message, gets an AI Draft with low-confidence fields highlighted beside the original text, edits any field (or falls back to fully manual entry), and confirms — producing an Order with a matched/created Customer.

**Blocked by:** 01 (foundation/RLS), 02 (extractor contract proven)

**Status:** code-complete — build+lint pass; live integration test blocked on Clerk/Supabase/Gemini keys

- [x] Ingest stores the pasted text as an Inbox Item; rate limit checked before AI call (`POST /api/ingest`, `lib/ingest.ts`, monthly cap via usage_counters)
- [x] Extractor returns a schema-validated Draft with per-field confidence and `missing_fields` (lifted prototype core; Gemini adapter, manual fallback when no key/failure)
- [x] AI failure/timeout path lands in manual entry with the original text visible (ReviewForm shows "تعذّر الاستخراج التلقائي" + original-text details)
- [x] Confirm creates order + order_items + order_event and matches/creates the Customer by normalized phone (`POST /api/orders/confirm`; sequential writes with inbox marked confirmed last — not a DB transaction, noted limitation)
- [ ] Integration tests: confirm flow, phone matching, RLS isolation — **pending live Supabase project** (offline plumbing proven in ticket 02 prototype: 96/96)
