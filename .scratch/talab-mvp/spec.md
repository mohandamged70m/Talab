# Talab MVP — Spec

Status: ready-for-agent
Source: `docs/Talab WhatsApp Order Manager for Small Sellers.md` (PRD), `GLOSSARY.md`, decisions in `docs/adr/`, open decisions in `docs/planning/open-questions.md`.

## Problem Statement

Small online sellers (clothing, home food, sweets, accessories) in Egypt receive most orders as WhatsApp/Instagram chat messages, voice notes, and screenshots. They retype orders into notebooks, forget some orders, mistype addresses/quantities, and cannot tell which customers order repeatedly. Copying a chat into Talab and confirming a ready-made draft removes retyping and lost orders.

## Solution

A mobile-first, Arabic-first RTL PWA. The **Owner** shares/pastes/uploads a **Customer**'s order chat into Talab; AI extracts a **Draft** (customer, phone, address, items, quantities, per-field confidence); the Owner edits low-confidence/missing fields and confirms in one tap; the **Order** moves through a status board (New, Preparing, Shipped, Delivered, Cancelled); **Customers** accumulate history automatically by normalized phone number; the Owner can send a WhatsApp confirmation (`wa.me`) and see a **Daily Summary**.

## User Stories

1. As an Owner, I want to paste a customer's WhatsApp message into Talab, so that I get a ready Draft order without retyping.
2. As an Owner, I want to share a message or screenshot to Talab from WhatsApp (PWA Share Target), so that capture takes under 15 seconds.
3. As an Owner, I want to upload a screenshot of an order chat, so that I get the same Draft as from pasted text.
4. As an Owner, I want to upload a voice note, so that I get the same Draft without typing.
5. As an Owner, I want fields the message did not contain left empty (never invented), so that I trust the Draft.
6. As an Owner, I want low-confidence fields highlighted beside the original text, so that I can fix errors before confirming.
7. As an Owner, I want to edit any Draft field, so that wrong extractions never become Orders.
8. As an Owner, I want one-tap confirmation to create the Order, so that nothing is lost between chat and board.
9. As an Owner, I want to create an Order manually when AI fails or times out, so that capture never blocks selling.
10. As an Owner, I want all Orders grouped by status, so that nothing gets forgotten.
11. As an Owner, I want to search and filter Orders and Customers, so that I can find an order or a past customer fast on my phone.
12. As an Owner, I want a Customer matched automatically by normalized phone number (+20 E.164), so that repeat buyers build one history with order count and total spent.
13. As an Owner, I want to open a Customer and see past Orders and total spent, so that I can reward repeat buyers.
14. As an Owner, I want one button to send an order confirmation on WhatsApp (`wa.me` prefilled message, no paid API), so that the Customer gets a clear confirmation.
15. As an Owner, I want today's orders, revenue, top items, and repeat customers in one glance, so that I know how the day went.
16. As an Owner, I want Arabic and English UI in RTL, so that I can use Talab in my language on a cheap Android phone over weak data.
17. As a Helper (P1), I want to see only Preparing and Shipped Orders, so that I can pack and ship without noise.
18. As an Owner, I want my Business's data isolated from other Businesses, so that customer phone numbers and addresses stay private.

## Implementation Decisions

- Stack per PRD §5: Next.js (App Router) + TypeScript + Tailwind, PWA manifest with `share_target` + service worker, Clerk auth, Supabase Postgres with RLS + private Storage, Gemini Flash-tier structured output, Zod validation, Vercel hosting. *(Settled in grilling Round 1: Clerk Organizations; Gemini Flash-tier — exact model pending current-limits research, OQ4.)*
- Deep modules (see `docs/planning/architecture.md`): **Ingest** (capture → Inbox Item), **Extractor** (Inbox Item → Draft, the highest-value seam; prompt/schema/retry/timeout hidden behind one interface), **OrderBook** (confirm Draft → Order + Order Events, status transitions), **CustomerBook** (phone normalization + matching + history), **Notifier** (`wa.me` message templates). One test seam per module; Extractor is tested through its interface with a fake model adapter.
- Schema: `businesses`, `members`, `customers`, `inbox_items`, `orders`, `order_items`, `order_events`, `usage_counters`, plus `products` in P1. Every table carries `business_id`; RLS restricts rows to Business members. Detail in `docs/planning/data-model.md`.
- AI contract: fixed JSON schema, per-field confidence 0–1, `missing_fields` list, null for unstated values, original address wording preserved. Detail in `docs/planning/ai-extraction.md`.
- Normalization before storage: phone → E.164 `+20`, Arabic-Indic digits → Western numerals, whitespace cleaned. Customer match by normalized phone; catalog fuzzy match by name via `pg_trgm` (P1).
- Human-in-the-loop (ADR-0001): nothing becomes an Order without Owner confirmation. Manual entry always available. Stale unconfirmed Drafts surface as a board badge/reminder — never auto-confirmed (OQ11).
- Confidence: fields below **0.7** are highlighted in review; model self-reported confidence is a hint only, eval-set accuracy is the bar (OQ6). Audio uses Gemini's native handling in the same Extractor call (OQ8).
- Money in MVP: no catalog/prices, so `orders.total` is nullable/Owner-entered and the AI never invents prices (OQ9); `payment_method`/`payment_hint` are records only — no payment-provider integration (OQ10). Daily Summary revenue counts Orders where a total was entered, until P1 pricing.
- Hosting: comply with plan terms for a real client pilot even if that means a paid tier; verify Vercel/Clerk/Supabase/Gemini terms and limits in the research pass (OQ12).
- No WhatsApp Cloud API, payments, inventory, courier integrations, storefront, or auto-reply in the MVP (ADR-0002).
- Raw screenshots/audio deleted **7 days after Order confirmation** (settled, OQ5); `inbox_items.raw_text` is kept (RLS-visible to its Business only) for extraction debugging (OQ7). Egypt PDPL Law 151/2020 check is a pre-pilot fact-finding task.
- Per-business AI rate limits + `usage_counters` to protect free-tier quota.

## Testing Decisions

- Test external behavior through each module's interface, not implementation details (per `to-spec`/`tdd`).
- Extractor: golden test set of Egyptian-Arabic/Arabizi messages (synthetic first, consented real anonymized messages in pilot) asserting field-level accuracy ≥90% target, null-not-invented for missing fields, digit/script normalization. Fake-model adapter for deterministic unit tests; a small live-model eval outside CI.
- OrderBook/CustomerBook: integration tests against a test database — confirm flow, status/event transitions, phone matching, RLS isolation between Businesses (security-critical).
- No prior art: greenfield repo. First seams are new, at the highest point (module interfaces), per codebase-design.

## Out of Scope

Online payments, inventory sync, courier integrations, public storefront, auto-replying to Customers; WhatsApp Cloud API ingestion, Instagram DM ingestion, automatic follow-up questions (all P2); Product catalog/pricing, Helper role, CSV export, delivery-fee/COD flags in MVP are P1 (PRD §4.2).

## Further Notes

Success metrics and risks: PRD §4.5–4.6. Delivery: `docs/planning/implementation-plan.md`. Definition of done for MVP: the pilot client uses Talab for real daily orders for at least a week with before/after numbers.
