# 08: Daily Summary, hardening, and pilot readiness

**What to build:** The Owner sees today's orders, revenue, top items, and repeat Customers in one glance; the app is hardened (rate limits, usage counters, retention cleanup, error handling) and ready to run the pilot client's real daily orders for a week.

**Blocked by:** 04, 05 (data to summarise). Retention settled: 7 days after confirmation (OQ5).

**Status:** code-complete (except Sentry + pilot checklist) — build+lint pass; live pilot blocked on keys + PDPL fact-check

- [x] Daily Summary: orders today, revenue = totals where entered (nullable/Owner-entered in MVP, OQ9) — AI never invents prices, top items, repeat customers (`/summary`, `GET /api/summary`)
- [x] Per-Business AI rate limits + `usage_counters` enforced (monthly cap `TALAB_AI_MONTHLY_LIMIT`, over-cap → manual entry)
- [ ] Sentry/logging wired — **not done** (no DSN; add `@sentry/nextjs` when keys exist)
- [x] Scheduled job deletes raw media 7 days after confirmation; `raw_text` kept (OQ5/OQ7) — `GET /api/cron/retention` (CRON_SECRET-protected; wire to Vercel Cron daily)
- [ ] Pilot checklist run: plan terms/limits verified and compliant tier budgeted (OQ12), PDPL check done (OQ5), consent note shown to the seller, **Gemini paid Tier 1 enabled before any real customer data is sent (free tier content is used to improve Google's products — research note, OQ4)** — **pending your keys/accounts**
