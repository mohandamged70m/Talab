# Talab web app

Next.js 16 + TypeScript + Tailwind v4. Arabic-first RTL PWA shell (ticket 01);
order capture/board land in tickets 03–08 (`.scratch/talab-mvp/issues/`).

## Run

```sh
npm install
cp .env.example .env.local   # fill in Clerk + Supabase keys
npm run dev                  # http://localhost:3000
npm run build                # production build (works keyless as a dev shell)
npm test                     # vitest unit tests (phone, extractor core, Cairo day…)
TALAB_LIVE=1 npm test -- live  # live E2E vs real Supabase+Gemini (creates+deletes 1 Business)
npm run icons                # regenerate PWA PNG icons + favicon.ico from public/icon.svg
```

Without keys the app still runs: auth pages explain Clerk isn't configured and
the home page shows setup status. Business creation (`POST /api/businesses`)
returns 503 until Clerk + Supabase are configured.

## External setup required (cannot be done from this repo)

1. **Clerk**: create an app with Organizations enabled; copy publishable/secret keys.
2. **Clerk JWT template "supabase"**: Dashboard → JWT templates → New (Supabase),
   so PostgREST receives `sub` = Clerk user id for the RLS policies.
3. **Supabase**: create a project, then apply every migration in `supabase/migrations/`
   in filename order (`init` → `atomicity` → `hardening` → `v2_sellers` → `dashboard`
   → `whatsapp_*` → `catalog`). Copy URL + anon/service-role keys.
   Retention cron: `vercel.json` schedules `/api/cron/retention` daily (set `CRON_SECRET`).
4. **Verify RLS**: run through `supabase/tests/rls_isolation.sql` with two
   Businesses — each user must see only their own rows (ticket 01 acceptance).

## End-user flow (verified live 2026-12-15)

Sign up (`/sign-up`) → home shows **إنشاء النشاط التجاري والبدء** → `/setup`
(name your Business) → `/capture`. Guarded pages (`/capture`, `/orders`, …)
show a sign-in or setup CTA instead of a dead-end notice when unauthenticated
or Business-less. AI extraction runs live on Gemini (`responseSchema` is the
protobuf format in `src/lib/extractor/prompt.ts` — the legacy OpenAPI-style
schema returns HTTP 400; see `scripts/probe-gemini.mjs`). The gated live test
above exercises capture → Gemini draft → confirmed order → transition →
Daily Summary against the real project and cleans up its Business.

Main pages: `/` dashboard · `/capture` · `/inbox` (+ `/inbox/[id]/review`) ·
`/orders` (+ `/orders/[id]`) · `/customers` (+ `/customers/[id]`) · `/summary` ·
`/products` (catalog + prices) · `/settings` (WhatsApp message templates) ·
`/whatsapp` (worker connection) · `/privacy`.

Planning/architecture source of truth lives in `../docs/` and `../GLOSSARY.md`.
