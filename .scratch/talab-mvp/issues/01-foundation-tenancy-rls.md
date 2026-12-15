# 01: Foundation — app shell, auth, Business tenancy, RLS

**What to build:** An Owner can sign up, create a Business (Arabic-first RTL shell), and sign in on their phone; every table exists with `business_id` and RLS so no Business can see another's rows.

**Blocked by:** None (can start immediately). Auth tenancy settled: Clerk Organizations (OQ3).

**Status:** in-progress — app shell built+verified; live Clerk/Supabase wiring blocked on project keys (none set in this environment)

- [x] Next.js/TypeScript/Tailwind app with RTL layout and PWA manifest shell (`web/` — Next 16.5, `lang="ar" dir="rtl"`, Noto Kufi Arabic, `manifest.ts` standalone/portrait, SVG icon; production build passes, `/` + `/manifest.webmanifest` smoke-tested 200)
- [ ] Business creation on signup; session carries Business + role — code written (`POST /api/businesses` via Clerk `auth()` org/user, Zod-validated, service-role client; keyless-safe 503 stubs), **not yet exercised live** (needs Clerk + Supabase projects)
- [x] Schema written for businesses/members/customers/inbox_items/orders/order_items/order_events/usage_counters with RLS policies (`web/supabase/migrations/20261215000001_init.sql` — not yet applied to a project)
- [ ] Test: cross-Business row isolation proven by an automated test — test script written (`web/supabase/tests/rls_isolation.sql`), **not yet run** (needs a real Supabase project + Clerk JWTs)

## Comments

- 2026-12-15: Scaffolded `web/` via create-next-app (Next 16.5.2, React 19, Tailwind v4); added @clerk/nextjs, @supabase/supabase-js, zod. Next 16 notes: middleware is now `proxy.ts` (Clerk's `clerkMiddleware` used as proxy default export), Cache Components rejects route `runtime` exports (removed). Clerk/Supabase are conditionally wired so the app builds and serves keyless. To go live: create Clerk app (Organizations) + "supabase" JWT template, create Supabase project, apply migration, fill `web/.env.local` — steps in `web/README.md`.
