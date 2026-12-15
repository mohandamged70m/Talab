# AI Extraction Contract — Talab MVP

Source: PRD §4.3, §6.4. This is the contract behind the **Extractor** seam (see [architecture.md](architecture.md), ADR-0001).

## Input

Raw text, image, or audio + business context (language `ar`/`en`, optional catalog in P1).

## Output (fixed JSON schema, Zod-validated)

- `customer_name` — or null
- `phone` — as stated in the message (normalized later, in CustomerBook)
- `address` — **original wording preserved**, or null
- `items[]` — `{ name, quantity, variant }` (variant = size/color if stated)
- `delivery_notes`, `payment_hint` — or null
- `confidence` — per-field 0–1 (customer_name, phone, address, items…)
- `missing_fields[]` — fields the message did not contain

## Prompt rules (non-negotiable)

1. Extract only what is stated. **Never fabricate** — unknown ⇒ `null`, and the field appears in `missing_fields`.
2. Return JSON only, matching the schema exactly.
3. Understand Egyptian Arabic, Franco-Arabic/Arabizi, mixed Arabic-Indic + Western digits, typos, informal phrasing.
4. Keep the original wording of the address; do not "correct" street/area names.
5. Human-in-the-loop: output is a **Draft**; an **Order** exists only after Owner confirmation. Fields with confidence **below 0.7** are highlighted in review (OQ6); self-reported confidence is a hint only — eval-set accuracy is the bar.

## Quality bar & eval plan

- Target: ≥90% field-level accuracy, ≤15% of fields edited by Owner (PRD §4.3/§4.5).
- Golden set: ~100 messages. Phase 1: synthetic Egyptian-Arabic cases covering text, screenshot-style, and voice-transcript orders, incl. missing-phone, missing-address, Arabizi, Arabic-Indic digits, multiple items/variants, COD hints. Phase 2 (pilot, Week 5): real messages with consent, anonymized, replacing/augmenting the synthetic set — the 90% claim is only made on Phase 2.
- No training on client data (PRD §6.5).

## Performance & failure

- Text <5s; image/audio <10s (PRD §4.4). Timeout or invalid JSON ⇒ one retry, then manual-entry mode (Extractor returns typed failure; UI shows original input).
- Per-Business rate limits via `usage_counters` before calling the model.

## Settled / remaining

- **Model (OQ4 research done, 15 Dec 2026 — `docs/research/gemini-extraction-limits.md`)**: start with **`gemini-3.5-flash-lite`** ($0.30/$2.50 per 1M paid, audio included in input rate; structured outputs; text/image/audio in); evaluate **`gemini-4-hydrogen`** (5× input cost) as the escalation model in the prototype eval. `gemini-2.5-flash` is deprecated (routes to 3.5 Flash-Lite). Pilot media cost is trivial either way (~$0.43 vs ~$1.64 per 200 orders at Standard paid rates).
- **Free-tier limits not publicly verified**: per-model RPM/RPD/TPM for general models are only in the signed-in AI Studio dashboard — check the project values there before relying on free tier. No billing is described as required for free tier.
- **Privacy constraint (new, from research)**: on the **free tier, content is "used to improve our products"**; paid tier: not used (Google model page). PRD §6.5 promises no training on client data — therefore **real customer text/media must not be sent to the free tier**; free tier is fine for the synthetic eval only, and the pilot needs paid Tier 1 (≥$5 prepay). Decision to confirm at pilot setup (recorded as pending in ticket 08 checklist).
- **Structured-output caveat**: schema is a supported subset only; several constraints (`minLength`, etc.) are unenforced — our Zod validation in the Extractor core is mandatory, not optional. Legacy `responseSchema` field name not verified in current docs (`responseFormat.text.schema` documented) — confirm at first live run.
- Confidence threshold 0.7 settled (OQ6). Audio via Gemini native handling in the same call (OQ8) — revisit only on prototype evidence.
