# Open Questions — Grilling Log

Grilling log: every open decision from PRD gaps (§11) and the grilling rounds, with its settlement. All decisions are settled as of Round 2 (2026-12-15); only fact-finding research tasks remain (marked as such).

## Round 1 — SETTLED (owner confirmed "Q1–Q6 yes", 2026-12-15)

- **OQ1 — First slice**: ✅ Prototype Extractor (prompt+schema+eval) before full UI. (Ticket 02 first.)
- **OQ2 — Pilot client**: ✅ Proceed without a named pilot client; synthetic test set first, real consented messages in pilot; no 90% claim until measured on real messages.
- **OQ3 — Auth/tenancy**: ✅ Clerk Organizations as-is (PRD §5).
- **OQ4 — AI provider**: ✅ Gemini Flash-tier + Zod + manual fallback. Research done 15 Dec 2026 (`docs/research/gemini-extraction-limits.md`, spot-verified on ai.google.dev): start `gemini-3.5-flash-lite`, escalation `gemini-4-hydrogen`; free-tier RPM/RPD/TPM not publicly published (AI Studio dashboard only). **New constraint from research**: free-tier content is used to improve Google's products → real customer data requires paid Tier 1; confirm at pilot setup (ticket 08).
- **OQ5 — Retention**: ✅ Delete raw screenshots/audio 7 days after Order confirmation. Remaining: Egypt PDPL 151/2020 check before pilot (fact-finding).
- **Ticket breakdown**: ✅ 8 tracer tickets (`.scratch/talab-mvp/issues/01–08`) approved as written — granularity and blocking edges confirmed.

## Round 2 — SETTLED (owner confirmed "Q1–Q7 yes", 2026-12-15)

- **OQ6 — Confidence threshold**: ✅ Highlight Draft fields below **0.7**; model self-reported confidence is a hint only — eval-set field accuracy is the source of truth.
- **OQ7 — Raw text retention**: ✅ Media deleted at day 7 (OQ5); `inbox_items.raw_text` **kept**, visible only to its Business via RLS (needed to debug extraction).
- **OQ8 — Audio path**: ✅ Gemini native audio in the single Extractor call; revisit with prototype evidence only if Arabic voice-note accuracy/cost proves worse.
- **OQ9 — Totals in MVP**: ✅ No catalog/prices in MVP → `orders.total` is **nullable / Owner-entered**; AI never invents prices. Daily Summary revenue = "revenue where a total was entered" until P1 pricing.
- **OQ10 — Money & payments**: ✅ `payment_method`/`payment_hint` are records only in MVP (e.g. COD, Vodafone Cash). No Paymob/Fawry/Lemon Squeezy in MVP.
- **OQ11 — Forgotten Drafts**: ✅ Stale unconfirmed Drafts surface as a badge/reminder on the board; never auto-confirmed (ADR-0001 holds).
- **OQ12 — Hosting plan**: ✅ Compliance over free tier: if research confirms Vercel Hobby is non-compliant for this client pilot, budget the paid tier. Verify Vercel/Clerk/Supabase/Gemini terms+limits in the research pass before ticket 01.

**All open decisions are now settled.** Remaining work items are fact-finding (research pass: Gemini limits/pricing OQ4, PDPL check OQ5, plan terms/limits OQ12), not decisions.

## Settled during setup

- Issue tracker: local markdown under `.scratch/<feature>/` (no git remote exists yet).
- Domain docs: single-context — `GLOSSARY.md` + `docs/adr/` at root.
- Canonical terms: Business, Owner, Helper, Customer, Inbox Item, Draft, Order, Order Item, Order Event, Product (P1), Daily Summary. See [GLOSSARY.md](../../GLOSSARY.md).
