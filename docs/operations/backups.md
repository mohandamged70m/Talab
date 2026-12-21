# Backup & Restore Runbook

What to back up, how, and how to prove a backup works. V3 targets one client
deployment, so this is deliberately small but must be *practiced*, not just
written.

## What holds state

| Where | What | Backup |
| --- | --- | --- |
| Supabase Postgres | Sellers, customers, captures, orders, items, status history, products, usage, WhatsApp connection rows | Supabase automated daily backups (paid plans add PITR). Keep the plan's retention window documented in the client handoff. |
| Supabase Storage | `inbox-media` bucket (screenshots / voice notes) | Transient by design: media is deleted 7 days after confirmation (30 days unconfirmed). The raw text that matters lives in `captures.raw_text` in Postgres. No separate backup needed; a restore loses at most pending media. |
| Fly.io volume `/data` | Baileys auth keys + `processed.json` dedupe file | Snapshot the volume before upgrades. Losing auth means re-linking the WhatsApp device (client scans a QR again). |
| Vercel project | Env vars (`CLERK_*`, `SUPABASE_*`, `GEMINI_API_KEY`, `WHATSAPP_INGEST_TOKEN`, `WHATSAPP_SELLER_ID`, `CRON_SECRET`) | Keep an encrypted copy in a password manager. Never commit them. |
| Fly.io worker | Env vars (`TALAB_INGEST_URL`, `TALAB_INGEST_TOKEN`, `WA_DATA_DIR`, optional `WA_PAIRING_PHONE`) | Same encrypted copy. |
| Code | This repo | Push to a git remote (none exists yet). |

## Restore drill (do once before handoff, then quarterly)

1. Create a throwaway Supabase project (or a branch database if the plan supports it).
2. Restore the latest backup into it.
3. Point a local/staging copy of `web/.env.local` at the throwaway project.
4. Run the app and verify: sign in, the seller loads, `/orders` shows the same
   order count as before, `/summary` totals match, `/products` lists the catalog.
5. Run `supabase/tests/rls_isolation.sql` in the SQL editor and check every
   count is as expected.
6. Record the date, backup age, and result in the table below.
7. Delete the throwaway project.

| Date | Backup age | Restored by | Result |
| --- | --- | --- | --- |
| _pending first drill_ | | | |

## If something breaks

- **Bad migration / data loss:** restore from Supabase backup or PITR to the
  timestamp before the change (the client may lose writes made after it).
  Announce the outage first; prefer a forward fix when writes matter.
- **WhatsApp worker lost:** re-deploy, re-link the device from `/whatsapp`
  (QR) and confirm messages flow again.
- **Secrets lost:** recover from the password manager; rotate keys if they may
  have leaked.

## RPO / RTO expectations

- RPO (acceptable data loss): up to one day with daily backups; minutes with PITR.
- RTO (time to be back online): a few hours for a manual restore and redeploy.

Write the real numbers agreed with the client here at handoff.

## Monitoring gaps (tracked)

Sentry is not installed yet (it needs `npm install @sentry/nextjs` in an
environment with Node.js). Until then, errors surface in Vercel/Fly logs and
the in-app error boundary. Add Sentry before handoff if the client wants
proactive alerts:

1. `npm install @sentry/nextjs` in `web/`.
2. Create a Sentry project, set `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN`.
3. Run the Sentry wizard or wire `instrumentation.ts` + `instrumentation-client.ts`.
4. Add `SENTRY_AUTH_TOKEN` for source maps in CI/Vercel.
