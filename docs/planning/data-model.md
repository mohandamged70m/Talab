# Data Model — Talab MVP

Source: PRD §6.3. Postgres (Supabase) with Row-Level Security on every table.

## Tables

| Table | Key columns | Notes |
| --- | --- | --- |
| `businesses` | id, owner_id (Clerk), name, language, currency, message_templates, created_at | The tenant. Everything hangs off this. |
| `members` | business_id, user_id, role (`owner`, `helper`) | Helper view is P1; table exists from MVP so RLS policies don't change later. |
| `customers` | id, business_id, name, phone_e164, default_address, notes, created_at | `phone_e164` **unique per business** — this is the match key. |
| `products` (P1) | id, business_id, name, aliases, price, active | Catalog; AI fuzzy-matches Order Item names (`pg_trgm`). |
| `inbox_items` | id, business_id, source (`text`/`image`/`audio` also `share_target`), raw_text, media_path, ai_result (jsonb), status (`draft`/`confirmed`/`discarded`), created_at | Raw media deleted after retention window (OQ5). |
| `orders` | id, business_id, customer_id, status, address, delivery_fee, total (nullable), payment_method, notes, source_inbox_id, created_at | Status: New, Preparing, Shipped, Delivered, Cancelled. `total` nullable/Owner-entered in MVP — AI never invents prices (OQ9). `payment_method` is a record only (OQ10). |
| `order_items` | id, order_id, product_id (nullable), name, quantity, unit_price, variant (size/color) | `name` = Customer's wording until P1 catalog match. |
| `order_events` | id, order_id, from_status, to_status, actor_id, created_at | Append-only audit of status changes. |
| `usage_counters` | business_id, month, ai_calls, orders_created | Protects free-tier AI quota; incremented in Ingest/Extractor. |

## Rules

- **RLS everywhere**: policies restrict each row to members of its `business_id`. Test cross-business isolation explicitly — customer phones/addresses are personal data.
- **Phone normalization** (before storage/matching): strip spaces/dashes, convert Arabic-Indic (٠١٢٣) and Eastern digits to Western, convert leading `01…`/`0020…` to E.164 `+20…`.
- **Uniqueness**: `(business_id, phone_e164)` on `customers`. Same phone in two Businesses = two different Customers (correct: different sellers).
- **Money**: `orders.total` computed from items (+ delivery_fee, P1); currency per Business (default EGP). Never trust AI-supplied totals — compute server-side (Zod-validated extraction supplies names/quantities, not prices, until P1 catalog).
- **Storage**: private bucket; signed URLs, short expiry; Gemini key server-only.
- **Retention**: scheduled job deletes `inbox_items` **media 7 days after Order confirmation** (settled, OQ5). `raw_text` is **kept** (OQ7) — RLS-visible to its Business only, retained for extraction debugging.
- Indexes: `(business_id, status, created_at)` on orders; `(business_id, phone_e164)` on customers; `pg_trgm` GIN on product/order-item names (P1).
