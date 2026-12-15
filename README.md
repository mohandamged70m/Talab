# Talab (طلب)

WhatsApp/Instagram order manager for small sellers in Egypt: turn a shared chat message, screenshot, or voice note into a clean, trackable order in two taps, with AI that understands Egyptian Arabic.

## Planning docs (read in this order)

| Doc | What it is |
| --- | --- |
| [docs/Talab WhatsApp Order Manager for Small Sellers.md](docs/Talab%20WhatsApp%20Order%20Manager%20for%20Small%20Sellers.md) | Original brief/PRD/business plan — the source material |
| [GLOSSARY.md](GLOSSARY.md) | Canonical domain language (single context) |
| [.scratch/talab-mvp/spec.md](.scratch/talab-mvp/spec.md) | MVP spec (to-spec template) |
| [docs/planning/architecture.md](docs/planning/architecture.md) | Modules, seams, and deep-module design |
| [docs/planning/data-model.md](docs/planning/data-model.md) | Tables, RLS, normalization, retention |
| [docs/planning/ai-extraction.md](docs/planning/ai-extraction.md) | AI extraction contract, prompt rules, eval plan |
| [docs/planning/implementation-plan.md](docs/planning/implementation-plan.md) | Tracer-bullet build order, phases, definition of done |
| [docs/planning/open-questions.md](docs/planning/open-questions.md) | Grilling log: decisions still open, with recommendations |
| [docs/adr/](docs/adr/) | Architecture decision records |
| [.scratch/talab-mvp/issues/](.scratch/talab-mvp/issues/) | Implementation tickets (one file per ticket) |

Agent/skill configuration: [AGENTS.md](AGENTS.md), [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md) (local markdown tracker), [docs/agents/domain.md](docs/agents/domain.md).

## Status

Application code lives in [`web/`](web/README.md) (Next.js 16, RTL PWA shell).
Tickets 01–08 are **code-complete** (production build + lint + 22 unit tests pass,
keyless-safe 503/manual fallbacks). Post-MVP hardening landed: atomic usage
counters + one-order-per-Draft, Cairo-calendar Daily Summary, upload limits,
`/inbox` drafts list, orders CSV export, PWA PNG/maskable icons, mobile bottom
nav, Arabic error mapping, security headers, Vercel retention cron.
Remaining before pilot: add `.env.local` keys (Clerk, Supabase, Gemini), apply
both Supabase migrations, run live verification (RLS isolation test, Gemini
eval, Sentry) — see [web/README.md](web/README.md) and each ticket in
`.scratch/talab-mvp/issues/`.
