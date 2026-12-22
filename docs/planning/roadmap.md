# Talab Roadmap — V1 → V3

Status: **V3 in progress**. V3 is the final planned major release for the single
client deployment; after it, only fixes and maintenance.

Decisions settled with the owner (Dec 2026):

- V3 targets **one client, one user** (one Seller account, one Owner login, one
  WhatsApp number). No multi-tenant SaaS, no subscriptions, no helper roles.
- Horizon: ~6–10 weeks of agent-assisted work.
- Documentation: this roadmap, a V3 spec + tickets in `.scratch/talab-v3/`
  when the client's feature list is final, and a short ADR per major decision.

## Version history

| Version | What it was | State |
| --- | --- | --- |
| **V1** | MVP: capture (paste/share/screenshot/voice) → AI extraction → review → confirmed Order, board, customers, daily summary, AR/EN RTL PWA | shipped |
| **V2** | `sellers` tenancy (one Seller per Clerk user), data-access layer, SQL views for totals/stats, dashboard KPIs, COD/payment tracking, delivery dates, CSV export, customer tags, inbound WhatsApp via the Baileys worker | shipped |
| **V3** | Final client delivery: catalog + pricing, message templates, courier export, reliability/observability, privacy/handoff | in progress |

## V3 scope

| Item | Decision | State |
| --- | --- | --- |
| Product catalog + prices + review-time matching | **IN** | done (2026-12-21) |
| Status-message templates (confirmed/shipped/delivered) | **IN** | done (2026-12-21) |
| Courier export preset | **IN** (confirm courier with client) | generic courier CSV + Bosta demo preset (2026-12-21); verify against Bosta's current template before live use |
| Reliability: Sentry, backup/restore runbook, worker watchdog | **IN** | runbook done (`docs/operations/backups.md`); worker already reconnects; Sentry pending (needs npm) |
| Privacy: PDPL consent note, privacy page, Arabic client guide | **IN** | done (2026-12-21) |
| Onboarding polish | **IN** | done (2026-12-21): dashboard getting-started checklist |
| Multi-session WhatsApp worker | **OUT** (single client, single session) | — |
| Helper role / team members | **OUT** | — |
| Automatic follow-up questions | **OUT** | — |
| Instagram DM ingestion | **OUT** | — |
| WhatsApp Cloud API | **OUT** (Baileys single session stays) | — |
| Billing / subscriptions / plans | **OUT** | — |

## Milestones

| # | Milestone | Est. | State |
| --- | --- | --- | --- |
| M0 | Docs cleanup + baseline tests | 1–2 days | docs done; tests blocked locally (no Node.js on this machine) |
| M1 | Catalog schema, DAL, API, UI, matching, tests | 1–2 weeks | done (2026-12-21), pending `tsc`/vitest run in a Node environment |
| M2 | Message templates + courier export | 3–5 days | done (2026-12-21); real courier format pending client input |
| M3 | Sentry, backups, worker hardening, performance | 1 week | backup runbook done; worker already has reconnect/heartbeat/graceful shutdown; Sentry + performance pass blocked (Sentry needs npm install, no Node.js here) |
| M4 | Privacy pages + Arabic guide + onboarding polish | 3–5 days | done (2026-12-21): `/privacy`, `docs/guides/client-guide-ar.md`, dashboard getting-started checklist |
| M5 | Client acceptance testing and fixes | 1–2 weeks | pending |
| M6 | Final deploy + handoff | 2–3 days | pending |

## Definition of done

- The client uses V3 for real daily orders for at least 2 weeks with zero lost orders.
- Catalog prices match the client's real prices; extraction accuracy ≥90% on their real messages.
- A backup has been restored once successfully in a drill; no unhandled errors in Sentry.
- Arabic client guide delivered; the client captures, confirms, ships and reads the summary unaided.
