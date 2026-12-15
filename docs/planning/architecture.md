# Architecture — Talab MVP

Deep modules per the `codebase-design` skill: small interfaces, lots of behaviour behind them, placed at clean seams. Terms (Module, Interface, Seam, Adapter, Depth) are used exactly as defined there.

## Flow

1. Owner shares/pastes/uploads → **Ingest** stores an `inbox_items` row (media to private Storage).
2. **Extractor** turns the Inbox Item into a Draft (AI call, schema validation, normalization).
3. Owner edits and confirms → **OrderBook** creates `orders` + `order_items` + `order_events`, links/creates the Customer via **CustomerBook**.
4. Owner moves status → **OrderBook** appends an `order_events` row. **Notifier** builds `wa.me` links on demand.

## Modules and their interfaces

### Extractor (the core seam — build/prototype this first)

- **Interface**: `extract(inboxItem, businessContext) → Draft` where Draft = structured fields + per-field confidence + `missing_fields`, or a typed failure (timeout/invalid) that the caller turns into manual entry.
- **Behind the seam**: Gemini prompt (Egyptian-dialect guidance), fixed JSON schema, retries, timeout, Zod validation, usage logging, digit/phone normalization. Callers/UI never know the model exists.
- **Adapter**: the model client. Production = Gemini; tests = fake returning canned responses. Two adapters exist from day one, so this is a real seam, not a hypothetical one.
- **Deletion test**: deleting it would scatter prompt+schema+retry+validation logic across every capture screen — it earns its keep.
- Contract detail: [ai-extraction.md](ai-extraction.md).

### Ingest

- **Interface**: `capture(businessId, source, payload) → inboxItemId` for source ∈ {paste, share_target, image_upload, audio_upload}.
- **Behind the seam**: auth check, per-business rate limit, media upload to private bucket, `inbox_items` row. Share Target landing and in-app upload converge here, so later WhatsApp Cloud API webhook (P2) feeds the same module.

### OrderBook

- **Interface**: `confirmDraft(inboxItemId, editedFields) → order`, `transition(orderId, toStatus, actor)`, `listOrders(businessId, status?, query?)`.
- **Behind the seam**: transaction creating order + items + event, status machine (New → Preparing → Shipped → Delivered; Cancelled reachable), event logging. Invariant: no Order without Owner confirmation (ADR-0001).

### CustomerBook

- **Interface**: `matchOrCreate(businessId, phoneE164, name, address) → customer`, `history(customerId) → orders + totals`.
- **Behind the seam**: phone normalization to `+20` E.164, uniqueness per Business, aggregation. Fuzzy catalog matching (`pg_trgm`) joins this module in P1.

### Notifier

- **Interface**: `confirmationLink(order) → wa.me URL`, `statusMessage(order, template)` (P1).
- **Behind the seam**: Arabic templates per Business, URL encoding. Deliberately no messaging API in MVP (ADR-0002).

## Cross-cutting

- **Tenancy**: every module takes `businessId` from the authenticated session (Clerk), never from client input. RLS in Postgres is the second wall (see [data-model.md](data-model.md), ADR-0003).
- **Rate limits/usage**: `usage_counters` checked in Ingest before any AI call.
- **Failure modes**: Extractor failure/timeout → Draft screen in manual-entry mode with the original text beside it. Ingest never blocks on AI. Stale unconfirmed Drafts get a board badge/reminder, never auto-confirmation (OQ11).
- **Audio**: Gemini native handling inside the same Extractor call (OQ8) — no separate STT seam unless the prototype proves it necessary.
- **Hosting**: plan terms must cover a real client pilot; paid tier if Hobby/other free tiers are non-compliant (OQ12).
- **Retention job**: scheduled deletion of raw media past the window (OQ5).

## Explicitly not modules yet

No `products`/catalog module until P1 (two-adapters rule: don't build a seam for a variation that doesn't exist yet). No webhook receiver until P2.
