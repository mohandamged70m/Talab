# Implementation Plan — Talab MVP

Tracer-bullet order (see `.scratch/talab-mvp/issues/`). Each ticket cuts a complete path through schema/API/UI/tests and is demoable alone. This refines PRD §8 (6-week plan) and §11 (build ingest+extraction first).

## Phase 0 — Decisions & spikes (before code)

- ✅ Round 1 settled (2026-12-15): prototype-first, synthetic set before pilot client, Clerk Organizations, Gemini Flash-tier, 7-day retention.
- ✅ Round 2 settled (2026-12-15): 0.7 confidence highlight + eval-as-bar (OQ6), keep `raw_text` / delete media (OQ7), Gemini-native audio (OQ8), nullable Owner-entered totals + payments-as-records (OQ9/OQ10), stale-Draft badge (OQ11), compliant hosting tier even if paid (OQ12). **No open decisions remain.**
- Remaining fact-finding (agent's job, via `research`): current Gemini pricing/free-tier limits before locking the exact model (OQ4); Egypt PDPL 151/2020 check before pilot (OQ5); Vercel/Clerk/Supabase plan terms (OQ12).
- **Prototype (throwaway)**: Extractor against the synthetic golden set — prompt + schema + normalization, measured field accuracy. Answers "does the core logic feel right?" before UI exists. (Ticket 02.)

## Phase 1 — Tracer bullet 1: paste → Draft → confirmed Order (text only, manual fallback)

Tickets 01–03: repo/tenancy/RLS foundation → Ingest+Extractor+review screen → confirm to Order with Customer match. Demo: paste a WhatsApp message, get a Draft, fix a field, confirm, see it as a New Order.

## Phase 2 — Board & customers

Tickets 04–05: status board with search/filters + Order Events; Customer history/totals; `wa.me` confirmation.

## Phase 3 — Capture everywhere

Tickets 06–07: screenshot upload (image extraction); voice-note upload (audio extraction); PWA Share Target + manifest/service worker. Daily Summary (ticket 08) can land here or Phase 2.

## Phase 4 — Hardening & pilot

Rate limits/usage, error handling everywhere, retention cleanup job, manual-entry polish, performance pass on low-end Android. Then PRD Week 5: onboard pilot client on their real phone, collect consented real messages, build Phase-2 eval set, fix top friction.

## P1 (after pilot validates)

Product catalog + pricing + fuzzy match, Helper role view, delivery fee/COD/notes, CSV export, status-message templates.

## P2 (paid tier)

WhatsApp Business Cloud API webhook into Ingest, automatic follow-up questions, courier exports, Instagram DM ingestion.

## Definition of done (MVP)

Per PRD §8: pilot client uses Talab for real daily orders for ≥1 week; capture <15s/order; AI correction rate <15%; orders recorded = 100%; written testimonial + before/after numbers.
