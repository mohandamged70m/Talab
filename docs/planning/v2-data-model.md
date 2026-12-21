# Talab v2 Data Model — Audit, ERD and Schema

Status: **implemented** — schema, data-access layer and UI/API cutover have landed; `web/src` uses the v2 names throughout.
Source of truth for the schema: [`web/supabase/migrations/20261218000002_v2_sellers.sql`](../../web/supabase/migrations/20261218000002_v2_sellers.sql).
Generated-style shared types: [`web/src/lib/database.types.ts`](../../web/src/lib/database.types.ts).

---

## 1. Audit of the current (v1) data layer

### What exists today

| Concern | Current state | Problem for v2 |
|---|---|---|
| Tenancy | `businesses` + `members`; every tenant table carries `business_id`; RLS helper `my_business_ids()` | Target is one `sellers` row per Clerk user, `seller_id` everywhere |
| Customers | `customers(business_id, phone_e164, name, default_address, notes)` unique `(business_id, phone_e164)` | Address/name duplicated into `orders.address` |
| Drafts | `inbox_items` with status `draft \| confirmed \| discarded` | Target table is `captures` (`pending \| confirmed \| discarded`), raw input + extraction JSON |
| Orders | `orders` stores `total numeric` and `address text`; `source_inbox_id` FK; `order_items.unit_price` nullable and unused in practice | Stored `total` drifts from line items; duplicated address; nullable prices |
| History | `order_events` (`from_status`, `to_status`, `actor_id`, `created_at`) with no direct tenant column | Rename to `order_status_history`, add `seller_id` / composite FK, `changed_at` |
| Totals / LTV | Computed in app code in `lib/summary.ts`, `customers/page.tsx`, `customers/[id]/page.tsx`, `/api/customers` | Inconsistent: customer detail counts cancelled orders in `orders_count` while LTV excludes cancelled; customer list excludes cancelled from both. No SQL views |
| Data access | Pages, API route handlers and every `lib/*.ts` module call `createServiceClient()` directly | No single data-access layer; cross-cutting rules are duplicated |
| Freshness | Client components call `router.refresh()` after fetch mutations only; no `revalidatePath`, no Realtime | Server-side or background changes leave pages/summary stale |
| Navigation | Links mostly present, but no guarantee every relation is linkable | Need links order↔customer, customer→orders, order→capture, summary figure→filtered orders |
| Atomicity | `confirmDraft` and `transitionOrder` do several REST calls with partial compensation | Multi-step writes are not a single DB transaction; RPC would be stricter |

Live data checked read-only before writing the migration (counts only): **1 seller/owner, 1 member, 2 customers, 4 captures, 3 orders (all delivered), 3 line items, 12 history rows, usage counters for 2026-12**. Live order totals are 500 / 800 / 900 with all `unit_price` NULL and `delivery_fee` NULL; each order's stored address matches its customer's `default_address`; confirmed captures already have `confirmed_at`.

### Delivered schema pillars

1. **Seller-scoped tenancy** — `sellers.id` replaces the old business id; owners keep their old business UUID, so existing storage paths and IDs remain valid.
2. **Single source of truth** — no stored order totals, no duplicated order address; customer identity is unique per `(seller_id, phone_e164)`.
3. **Tenant-safe composite FKs** — children cannot point at another seller's customer/capture/order because the seller id travels with each FK.
4. **SQL views for aggregates** — totals, customer counts/LTV, daily summary, top items.
5. **RLS as the second wall** — `my_seller_id()` reads the Clerk `sub` from the JWT and scopes every table/view.

---

## 2. ERD

```mermaid
erDiagram
  sellers ||--o{ customers : "owns (seller_id)"
  sellers ||--o{ captures : "owns (seller_id)"
  sellers ||--o{ orders : "owns (seller_id)"
  sellers ||--o{ order_items : "owns (seller_id)"
  sellers ||--o{ order_status_history : "owns (seller_id)"
  sellers ||--o{ usage_counters : "owns (seller_id)"

  customers ||--o{ orders : "places (customer_id, seller_id)"
  captures ||--o| orders : "source of (source_capture_id, seller_id)"
  orders ||--o{ order_items : "contains (order_id, seller_id)"
  orders ||--o{ order_status_history : "records (order_id, seller_id)"
  orders ||--|| order_totals : "computed by view"

  sellers {
    uuid id PK
    text clerk_user_id UK "Clerk user id"
    text clerk_org_id
    text name
    text language "ar|en"
    text currency "ISO 4217 default EGP"
    jsonb message_templates
    timestamptz created_at
    timestamptz updated_at
  }

  customers {
    uuid id PK
    uuid seller_id FK
    text name
    text phone_e164 "UNIQUE(seller_id, phone_e164)"
    text default_address
    text notes
    timestamptz created_at
    timestamptz updated_at
  }

  captures {
    uuid id PK
    uuid seller_id FK
    text source "text|share_target|image|audio"
    text raw_text
    text media_path
    jsonb extraction
    text status "pending|confirmed|discarded"
    timestamptz confirmed_at
    timestamptz created_at
  }

  orders {
    uuid id PK
    uuid seller_id FK
    uuid customer_id FK "nullable, composite with seller_id"
    uuid source_capture_id FK "nullable, one order per capture"
    text status "new|preparing|shipped|delivered|cancelled"
    numeric delivery_fee "NOT NULL default 0, >= 0"
    text payment_method "preserved legacy field"
    text notes
    timestamptz created_at
    timestamptz updated_at
  }

  order_items {
    uuid id PK
    uuid order_id FK
    uuid seller_id FK
    text name
    integer quantity "> 0"
    numeric unit_price "NOT NULL default 0, >= 0"
    text variant
  }

  order_status_history {
    uuid id PK
    uuid order_id FK
    uuid seller_id FK
    text from_status "nullable (opening row)"
    text to_status
    text actor_id "Clerk user id"
    timestamptz changed_at
  }

  usage_counters {
    uuid seller_id PK
    text month PK "YYYY-MM"
    integer ai_calls
    integer orders_created
  }
```

### Relationship explanations

| Relationship | Cardinality | Delete rule | Why it is shaped this way |
|---|---|---|---|
| `sellers` → every tenant table | 1 : N | `ON DELETE CASCADE` | Every row belongs to exactly one Clerk seller; all queries and policies scope by `seller_id`. |
| `customers` → `orders` | 1 : N | `ON DELETE RESTRICT` | A customer with orders cannot be deleted; the UI should explain why. `customer_id` may be NULL (order without a usable phone). The FK is composite `(customer_id, seller_id) → customers(id, seller_id)` so an order can never link to another seller's customer. |
| `captures` → `orders` | 1 : 0..1 | `ON DELETE SET NULL (source_capture_id)` | Drafts become orders only on explicit owner confirmation. A capture may be deleted/discarded without deleting or corrupting the confirmed order. A partial unique index `orders_source_capture_unique` enforces **one order per capture** so double-confirm loses cleanly. |
| `orders` → `order_items` | 1 : N | `ON DELETE CASCADE` | Line items are meaningless without their order; the composite FK `(order_id, seller_id)` prevents cross-seller children. |
| `orders` → `order_status_history` | 1 : N | `ON DELETE CASCADE` | Audit trail of status changes; opening row has `from_status = NULL` and `to_status = 'new'`. A check forbids `from_status = to_status`. |
| `orders` → `order_totals` (view) | 1 : 1 | n/a | `items_subtotal = Σ(quantity × unit_price)` and `total = items_subtotal + delivery_fee`. Totals are **never stored**. |
| `customers` → `customer_stats` (view) | 1 : 1 | n/a | `orders_count` and `lifetime_value` count **non-cancelled** orders only; `last_order_at` is the newest non-cancelled order. |

### Derived views (single source for numbers)

| View | Columns | Used for |
|---|---|---|
| `order_totals` | `order_id`, `seller_id`, `customer_id`, `status`, `created_at`, `delivery_fee`, `items_subtotal`, `total` | Every order total, order cards, CSV export |
| `customer_stats` | `customer_id`, `seller_id`, `orders_count`, `lifetime_value`, `last_order_at` | Customer list/detail stats, repeat-buyer detection |
| `daily_order_stats` | `seller_id`, `cairo_date`, `orders_count`, `revenue_orders_count`, `revenue` | Today's Summary (Africa/Cairo day, excludes cancelled) |
| `daily_item_sales` | `seller_id`, `cairo_date`, `name`, `quantity_sold` | Today's Summary top items |

All views use `security_invoker = true`, so the caller's RLS scoping applies to the underlying tables. `cairo_date` is `(created_at at time zone 'Africa/Cairo')::date` and matches the app's `cairoDateKey()` helper.

---

## 3. Constraints, indexes and RLS

### Key constraints

- `sellers.clerk_user_id` unique; name 1–120 chars; `language in ('ar','en')`; currency 3 uppercase letters; `message_templates` must be a JSON object.
- `customers`: unique `(seller_id, phone_e164)` (renamed `customers_seller_phone_key`); E.164 format check `^\+[1-9][0-9]{7,14}$`; unique `(id, seller_id)` as the composite FK target.
- `captures`: status `pending|confirmed|discarded`; confirmed rows must have `confirmed_at`; source check retained.
- `orders`: status enum check retained; `delivery_fee NOT NULL DEFAULT 0 CHECK (>= 0)`; unique `(id, seller_id)`; one-order-per-capture partial unique index; composite FKs as above.
- `order_items`: `unit_price NOT NULL DEFAULT 0 CHECK (>= 0)`; quantity check retained (`> 0`); non-blank name check; composite order FK.
- `order_status_history`: `from_status`/`to_status` allowed values; `from_status IS DISTINCT FROM to_status`; composite order FK.
- `usage_counters`: `(seller_id, month)` primary key; `increment_usage(p_seller_id, p_month, p_ai_calls, p_orders_created)` replaces the old RPC signature and is granted to `service_role` only.

### Indexes added

- `captures`: `(seller_id, status, created_at desc)`, `(seller_id, created_at desc)`, partial `(status, confirmed_at, created_at) WHERE media_path IS NOT NULL` (retention cron).
- `orders`: `(seller_id, status, created_at desc)`, `(seller_id, created_at desc)`, partial `(seller_id, customer_id, created_at desc) WHERE customer_id IS NOT NULL`, unique partial `(source_capture_id) WHERE source_capture_id IS NOT NULL`.
- `orders` has indexes on every filtered/sorted board path; `customers` has `(seller_id, created_at desc)`; `order_items` has `(seller_id)`; `order_status_history` has `(order_id, changed_at)` and `(seller_id, changed_at desc)`.

### RLS

- `public.my_seller_id()` is `SECURITY DEFINER`, `STABLE`, with `search_path = public`; it returns the seller whose `clerk_user_id` equals `auth.jwt() ->> 'sub'`.
- `sellers` policy matches the JWT `sub` directly.
- Every other table has `<table>_seller_all` with `using (seller_id = (select public.my_seller_id()))` and the same `with check`, applicable to both `anon` and `authenticated` JWTs (Clerk third-party JWT via publishable key). Explicit table privileges are granted to `anon`, `authenticated`, `service_role`.
- Isolation test: [`web/supabase/tests/rls_isolation.sql`](../../web/supabase/tests/rls_isolation.sql) (runs in a transaction and rolls back).

---

## 4. How the six v2 rules are satisfied

| Rule | Implementation |
|---|---|
| 1. Drafts are captures; confirming creates the order and links `source_capture_id`; no manual re-entry | `captures` holds raw input/extraction/status; `confirmCapture()` in `lib/data/mutations.ts` creates the order with `source_capture_id`, inserts items/history, marks capture confirmed, enforces one order per capture via unique index. |
| 2. Totals / LTV / counts / Today's Summary come from SQL, never stored | `order_totals`, `customer_stats`, `daily_order_stats`, `daily_item_sales` views; dropped `orders.total` and `orders.address`. |
| 3. Customer matching by normalized Gemini phone; repeat buyers merge automatically | `normalizePhoneE164()` → `(seller_id, phone_e164)` lookup → update missing name/address or create customer; 23505 race reuses existing row. |
| 4. Delete rules | Order delete cascades items/history; customer with orders is `RESTRICT` (DAL maps 23503 to `customer_has_orders`); discarding/deleting a capture sets `orders.source_capture_id` NULL and never touches the order; discard only updates `status = 'pending'` rows. |
| 5. Freshness | DAL is server-only; after mutations, the caller (server action/route handler) must call `revalidatePath` for `/orders`, `/customers`, `/customers/[id]`, `/summary`, `/inbox`, and client components should `router.refresh()`; optional Realtime subscription for cross-tab freshness. UI wiring waits for approval. |
| 6. Real navigation | Data layer returns IDs needed for links; order detail includes `customer_id` and `source_capture_id`; customer detail includes order IDs; summary provides counts/date that can link to filtered orders. UI wiring waits for approval. |

---

## 5. Data-access layer (server-only, no UI changes yet)

New files:

- `web/src/lib/database.types.ts` — shared generated-style types for tables, views, and RPCs.
- `web/src/lib/data/schemas.ts` — Zod input schemas and status flow (pure, testable).
- `web/src/lib/data/client.ts` — typed service-role client + `requireSellerId()` guard and chunk helper.
- `web/src/lib/data/types.ts` — view/read-model types used by pages and actions.
- `web/src/lib/data/queries.ts` — read functions: seller lookup/search, customers list/detail, orders board/detail/export, captures list/get, daily summary, retention query, capture record mapper.
- `web/src/lib/data/mutations.ts` — writes: create seller, customer update/delete, capture insert/extraction/discard/confirm, order transition/update/delete, item update, usage quotas, retention media handling.

Contract notes:

- Pages, components and route handlers must import from these modules only; once the UI/API cutover lands, no component or page should import `@supabase/supabase-js` or call Supabase directly.

- Every seller-scoped function takes `sellerId` as its first argument, resolved from the authenticated session (`sellers.clerk_user_id` via Clerk user id), never from client input. `requireSellerId()` throws on empty ids.
- The service-role client bypasses RLS, so the explicit `.eq("seller_id", sellerId)` in every query/mutation is mandatory; RLS is the second wall for anon/JWT access.
- `getSellerByClerkId` is the bootstrap lookup and is intentionally unscoped; `listCaptureMediaDueForRetention` is the only cross-seller read and is intended for the cron route.
- `confirmCapture`/`transitionOrder` preserve existing app-level compensation behavior. They are still multiple REST calls rather than one DB transaction; see open decision below.

Existing test suite, `tsc --noEmit` and ESLint on the new files pass. The existing app still reads v1 tables, so the migration must be applied alongside the UI/API cutover (see migration plan).

---

## 6. Decisions for your approval

1. **Preserved legacy fields** not in the v2 text list: `sellers.clerk_org_id`, `sellers.language`, `sellers.currency`, `sellers.message_templates`, `sellers.updated_at`, `orders.payment_method`, `order_status_history.actor_id`, `order_items.variant`, `customers.notes`, `captures.media_path`, and the `usage_counters` table/RPC. Keeping them avoids data loss; say if any should be dropped.
2. **Helper memberships**: v1 allowed `helper` members in `members`, but target has one seller per Clerk user. Migration creates a seller row for helper-only users, but old business data stays with the owner; helper access isn't modeled yet.
3. **Legacy totals backfill**: old `orders.total` is pushed into `order_items.unit_price` (remaining cents on a 1-qty adjustment line) so computed totals match live 500/800/900. Existing priced item lines are left untouched (preflight flags mismatches). Confirm this accounting is acceptable.
4. **Price entry in the UI**: `order_items.unit_price` and `orders.delivery_fee` now drive totals and default to 0. The old review form collected a single `total`; the new UI will need per-line prices and delivery fee (or explicit zero for unpriced orders). Confirm desired UX.
5. **`revenue_orders_count` semantic**: current view counts today's non-cancelled orders whose computed total is `> 0` (old summary counted orders with a non-null entered total). Could instead count all orders today; choose before UI copy is updated.
6. **Seller deletion caveat**: customer FK uses `ON DELETE RESTRICT` as required. Because both customers and orders cascade from `sellers`, a future seller-account deletion should delete orders before customers (or use a dedicated RPC) to avoid RESTRICT firing first. Normal customer deletion is blocked as intended.
7. **Transactional RPC follow-up**: if you want strict single-transaction confirm/transition, we can add `confirm_capture(...)` / `transition_order(...)` SQL functions in a follow-up migration and route the DAL through them.
8. **View performance**: `daily_order_stats` / `daily_item_sales` scan the seller's orders to compute the Cairo date. Fine for MVP data size; if order volume grows, add a date-bounded SQL function or expression-preserving query.

No UI changes will be made until you approve these points.
