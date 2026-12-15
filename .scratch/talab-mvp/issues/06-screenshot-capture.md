# 06: Screenshot capture (image upload → Draft)

**What to build:** The Owner uploads a screenshot of an order chat and gets the same Draft flow as pasted text — same review screen, same confidence highlighting, same confirmation.

**Blocked by:** 03 (ingest/review/confirm path exists)

**Status:** code-complete — build+lint pass; live check blocked on keys

- [x] Image stored in private bucket; Inbox Item source = image (multipart `/api/ingest` → storage `inbox-media`; signed URLs are generated on read in later tickets — MVP reads via service role server-side only)
- [x] Extractor sends image inlineData to Gemini (25s timeout guard); failures degrade to manual entry (the <10s budget is not yet measured live)
- [x] Raw image covered by the retention cleanup (7 days after confirmation, OQ5 — job in ticket 08)
