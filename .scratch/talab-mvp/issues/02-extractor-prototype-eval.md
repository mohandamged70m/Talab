# 02: Extractor prototype + eval set (throwaway spike)

**What to build:** A standalone prototype of the Extractor (prompt + JSON schema + Zod + normalization) measured against a synthetic Egyptian-Arabic golden set; report field-level accuracy and go/no-go for the Gemini model choice. Code is throwaway; the contract and measurements carry into ticket 03.

**Blocked by:** None (can start immediately). Settled: synthetic set first (OQ2), Gemini Flash-tier (OQ4 — verify current limits via research), confidence highlight threshold 0.7 with eval accuracy as the bar (OQ6).

**Status:** in-progress — offline plumbing done; live accuracy blocked on `GEMINI_API_KEY` (none set in this environment) + research note pending

- [x] Golden set of synthetic cases: text, Arabizi, Arabic-Indic digits, missing phone/address, multiple items/variants, COD hint (`prototype/extractor/golden-set.json`, 12 cases incl. image/audio transcript placeholders, price-question and name-only edge cases)
- [x] Missing/unstated fields come back null and listed in `missing_fields` — never invented (asserted by the eval runner: 0 fabrications; core derives `missing_fields` from nulls rather than trusting the model)
- [x] Phone/address/digit normalization verified on the set (Arabic-Indic digits, `+20` spaced, trunk-0 → E.164; quantity strings coerced)
- [x] Model/limits decision recorded — research note `docs/research/gemini-extraction-limits.md`: start `gemini-3.5-flash-lite`, evaluate `gemini-4-hydrogen` as escalation; free-tier per-model limits only in AI Studio dashboard (not verified publicly); **free-tier content is used to improve Google's products → real customer data needs paid Tier 1** (confirm at pilot setup, ticket 08)
- [ ] Live accuracy report — **pending only**: set `GEMINI_API_KEY` (synthetic eval may use free tier), run `node prototype/extractor/run-eval.mjs --adapter=gemini` (try both models via `GEMINI_MODEL`); bar is ≥90% field accuracy **and zero fabrications**. Also confirm the structured-output request field name (`responseSchema` legacy vs `responseFormat.text.schema`) at first live run.

## Comments

- 2026-12-15: Prototype built at `prototype/extractor/` (throwaway; prompt + pure core are the liftable parts). Offline annotated run: 96/96 field checks, 0 fabrications, exit 0 — this proves Zod/normalization/missing-fields plumbing, **not** model quality. Live `--adapter=gemini` correctly SKIPs with exit 2 when no key is set. OQ4 research (Gemini models/pricing/limits, primary sources) dispatched to `docs/research/gemini-extraction-limits.md`.
- 2026-12-15: Research landed (`docs/research/gemini-extraction-limits.md`), key claims spot-verified directly on ai.google.dev (3.5 Flash-Lite model page: structured outputs supported, $0.30/$2.50 paid, free tier "Used to improve our products: Yes" vs paid "No"). Prototype default model changed `gemini-2.5-flash` (deprecated) → `gemini-3.5-flash-lite`; response schema switched to documented type-array nullables. Offline eval re-run after changes: still 96/96, 0 fabrications. **Only remaining ticket-02 item: live accuracy run, blocked solely on `GEMINI_API_KEY`.**
