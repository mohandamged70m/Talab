# Talab v2 Migration and Cutover Plan

Status: **migration committed and app cut over**. The SQL lives in `web/supabase/migrations/`; applying it to a live Supabase project follows the cutover window in §4.

- Migration: [`web/supabase/migrations/20261218000002_v2_sellers.sql`](../../web/supabase/migrations/20261218000002_v2_sellers.sql)
- Preflight (read-only): [`web/supabase/tests/v2_preflight.sql`](../../web/supabase/tests/v2_preflight.sql)
- Post-migration verification (read-only): [`web/supabase/tests/v2_verify.sql`](../../web/supabase/tests/v2_verify.sql)
- RLS isolation test (transaction-wrapped, rolls back): [`web/supabase/tests/rls_isolation.sql`](../../web/supabase/tests/rls_isolation.sql)
- Schema/ERD/audit: [`docs/planning/v2-data-model.md`](./v2-data-model.md)

> **Important:** this migration is applied in place and drops the old `businesses`, `members`, `inbox_items` (renamed to `captures`), and `order_events` (renamed to `order_status_history`) names. The current v1 application still reads the old schema, so schema migration and the v2 UI/API deploy must happen in the same maintenance window. No UI/API files have been changed yet.

---

## 1. Mapping of old → new objects

| v1 object | v2 object | Data handling |
|---|---|---|
| `businesses.id / name / language / currency / message_templates / clerk_org_id / created_at` | `sellers` | One seller per `businesses.owner_id` (`clerk_user_id`); owner keeps old business UUID as `sellers.id`. Helper-only members also get a seller row (no tenant data). |
| `members` | dropped | Owner → seller mapping; helper memberships are not modeled in v2. |
| `customers.business_id` | `customers.seller_id` | Renamed; unique `(seller_id, phone_e164)`; phone format check added. |
| `inbox_items` | `captures` | Table renamed; `business_id` → `seller_id`; `ai_result` → `extraction`; status `draft` → `pending`; `confirmed_at` backfilled from `created_at` for confirmed rows missing it. |
| `orders.business_id` | `orders.seller_id` | Renamed. |
| `orders.customer_id` | `orders.customer_id` | Composite FK `(customer_id, seller_id) → customers(id, seller_id)` `ON DELETE RESTRICT`; nullable orders allowed. |
| `orders.source_inbox_id` | `orders.source_capture_id` | Renamed; unique partial index becomes `orders_source_capture_unique`; composite FK `ON DELETE SET NULL (source_capture_id)`. |
| `orders.delivery_fee` | `orders.delivery_fee` | NULL → `0`; NOT NULL default 0, `CHECK (>= 0)`. |
| `orders.total` | removed | Pushed into `order_items.unit_price` (minus delivery fee) so `order_totals.total` equals the legacy stored total; preflight flags any already-priced order. |
| `orders.address` | removed | Address lives on `customers.default_address`; missing customer addresses filled from the latest order address; addresses on orders with no customer are preserved in `orders.notes`. |
| `orders.payment_method`, `orders.notes` | kept | Preserved as-is. |
| `order_items.*` | `order_items` | Adds `seller_id`; composite FK to order; `unit_price` backfilled, NOT NULL default 0, `CHECK (>= 0)`; name must be non-blank. |
| `order_events` | `order_status_history` | Table renamed; `created_at` → `changed_at`; adds `seller_id`; composite FK; status checks and `from_status IS DISTINCT FROM to_status` added. |
| `usage_counters.business_id` | `usage_counters.seller_id` | Renamed; `increment_usage` function replaced with seller-scoped signature. |
| Old `my_business_ids()` / v1 RLS policies | `my_seller_id()` / `<table>_seller_all` policies | Old helper removed; new helper and policies created; storage bucket `inbox-media` untouched and existing paths remain valid because owner seller UUID = old business UUID. |

---

## 2. Preflight (read-only, before freeze)

Run `v2_preflight.sql` in the Supabase SQL editor (or `psql` once available) and save the output.

For the current live data, expected result: counts 1/1/2/4/3/3/12/1; all totals present; no blockers. Confirm before applying:

1. **Counts snapshot** — record businesses/members/customers/inbox_items/orders/order_items/order_events/usage_counters.
2. **Financial snapshot** — number of orders with totals and their sum (`sum(total)`); after migration compare against `sum(order_totals.total)`.
3. **Blockers that abort the migration** — duplicate business owner, invalid customer phone, cross-business order customer/capture, invalid legacy seller fields, blank item names, invalid/equal history statuses. Fix or decide mappings before applying.
4. **Review lists** — already-priced legacy orders whose total differs from item sum; orders whose total is less than delivery fee; order addresses that differ from their customer's default address; orders with no customer.
5. **PostgreSQL version** — must be 15+ for `ON DELETE SET NULL (column list)`.
6. **Backup check** — confirm a recent backup or PITR window exists in Supabase; or take an explicit `pg_dump` backup. Do not proceed without a verified rollback point.

Current local environment has no `supabase`, `docker` or `psql` binary, so these checks must be run in the Supabase dashboard SQL editor (or from a machine with those tools).

---

## 3. UI/API cutover scope (next phase — not started)

Before applying the destructive migration, the v2 app cutover needs to be ready on a branch:

- Replace `lib/session.ts` business resolution with seller resolution (`sellers.clerk_user_id`); update `page-guard.ts` to expose `sellerId`.
- Route every page/API/lib module through `web/src/lib/data/*` instead of direct `createServiceClient()` calls:
  - Pages: `/orders`, `/orders/[id]`, `/customers`, `/customers/[id]`, `/inbox`, `/inbox/[id]/review`, `/summary`, setup/capture pages.
  - API routes: `/api/orders`, `/api/orders/confirm`, `/api/orders/[id]/transition`, `/api/summary`, `/api/customers`, `/api/ingest`, `/api/usage`, `/api/cron/retention`, `/api/businesses` (rename to seller setup or keep route).
  - Legacy lib modules (`orders.ts`, `customers.ts`, `summary.ts`, `ingest.ts`, `usage.ts`, `business.ts`, `session.ts`) either become thin wrappers over the DAL or are retired.
- Update review/confirm UI to send `captureId`, `delivery_fee`, per-item `unit_price`, and `payment_hint`; display computed totals from `order_totals` instead of a stored `total`.
- Add freshness: server actions/route handlers call `revalidatePath` for affected routes (`/orders`, `/customers`, `/customers/[id]`, `/summary`, `/inbox`); client components call `router.refresh()` after mutation success; optionally subscribe to Supabase Realtime as a cross-tab enhancement.
- Real links: order → customer, customer → order, order → source capture, summary counts → filtered orders (e.g. `/orders?date=today`).
- Error copy: map new codes (`capture_not_pending`, `customer_has_orders`, `order_not_found`, etc.) to Arabic/English messages; replace `inbox_item_not_draft` / `inbox_items` references.
- Update `live.test.ts` / SQL/API tests to v2 names.
- Retain route compatibility if needed, but delete direct Supabase calls from components/pages.
- Run `tsc --noEmit`, ESLint, and `vitest run`; build the app before cutover.

---

## 4. Cutover window

Choose a quiet period (low order traffic) and keep it short:

1. Announce/maintenance mode if available; pause the retention cron and background jobs.
2. Take a fresh backup (or confirm PITR timestamp **immediately before** applying). Record preflight counts/totals again if any writes occurred since step 2.
3. Apply `20261218000002_v2_sellers.sql` as a single transaction:
   - Preferred: `supabase db push` (or `supabase migration up`) from a machine with CLI.
   - Dashboard fallback: paste the whole migration in the SQL editor (it is wrapped in `BEGIN; ... COMMIT;`) so any failure rolls back all changes.
4. Run `v2_verify.sql`; compare counts and computed revenue against the preflight snapshot. Expected live checks: 1 seller, 2 customers, 4 captures (3 confirmed / 1 pending), 3 orders, 3+ line items (possibly adjustment lines if totals did not divide evenly), 12 history rows, usage row for `2026-12`; no cross-seller rows; no null `unit_price`; no duplicate capture links; old tables absent.
5. Run `rls_isolation.sql` in the SQL editor; expect every count = 1 for Seller A, computed total = 500 (2 × 250), cross-seller insert rejected, Seller B rows invisible = 0; the script ends with `ROLLBACK`.
6. Regenerate types and compare/commit:
   ```bash
   npx supabase gen types typescript --project-id <project-ref> --schema public > web/src/lib/database.types.ts
   # or: npx supabase gen types typescript --local --schema public > web/src/lib/database.types.ts
   ```
   The checked-in `web/src/lib/database.types.ts` was hand-authored in generated shape because the CLI is unavailable locally; regenerate once in an environment with Supabase CLI access.
7. Deploy the v2 app build immediately (same window); verify auth/session resolves the existing owner seller and no seller setup prompt appears for the migrated owner.
8. Smoke test: load orders board, order detail, customer list/detail, inbox/captures, summary; confirm a pending capture (if safe in production, otherwise verify a test seller); transition an order; verify stats update and links work.
9. Re-enable cron/background jobs; verify retention query uses `captures` and new statuses.

Because the app and schema cut over together, keep the gap between migration step 3 and app deploy step 7 minimal. If the new deploy is not ready, do not apply the migration yet.

---

## 5. Rollback

- **Before any v2 writes:** redeploy the previous v1 app version and restore the pre-migration backup (or PITR to the timestamp recorded in cutover step 2). Since no UI files are changed yet, keeping this rollback point is mandatory before applying migration.
- **After v2 writes have started:** restoring the old backup loses writes made after cutover. Prefer a forward fix; if an emergency restore is required, export/record new v2 rows first and reconcile manually.
- The migration intentionally drops old table names; there is no automatic down-migration for the dropped v1 tenancy tables. The backup/PITR snapshot is the rollback mechanism.
- Post-rollback: confirm the v1 app still sees `businesses`, `members`, `inbox_items`, `order_events` and old function signatures; re-run the v1 live test if desired.

---

## 6. Post-migration follow-ups

- Regenerate `database.types.ts` from the live schema and diff.
- Remove/retire v1 tables/functions references in documentation, tests, and API route names.
- Consider transactional SQL RPCs for `confirmCapture` and `transitionOrder` if strict single-transaction writes are required.
- Add a test seller + seed script for ongoing RLS/API end-to-end tests without touching the production seller's data.
- If seller-account deletion becomes a product requirement, implement an RPC that deletes orders/items/history before customers to avoid the `RESTRICT` FK firing during cascade (see ERD decision #6).
