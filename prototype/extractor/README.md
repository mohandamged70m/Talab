# THROWAWAY PROTOTYPE — Extractor (ticket 02)

**Question:** Does the extraction contract (prompt rules + JSON schema + normalization + null-not-invented plumbing) hold on Egyptian-Arabic cases, and what is the live model's field-level accuracy against the golden set?

This is throwaway code to answer that question (prototype skill). The prompt/schema in `prompt.mjs` and the pure functions in `core.mjs` are the parts worth lifting into the real Extractor module; the rest stays here.

## Run

```sh
npm install                 # once, for zod
node run-eval.mjs           # offline: annotated adapter — PIPELINE FIDELITY only (Zod + normalization + missing_fields derivation), NOT model accuracy
GEMINI_API_KEY=... node run-eval.mjs --adapter=gemini   # live eval (needs key; default model gemini-3.5-flash-lite per docs/research/gemini-extraction-limits.md; escalation candidate gemini-4-hydrogen via GEMINI_MODEL)
```

Windows PowerShell: `$env:GEMINI_API_KEY="..."` instead of the inline assignment.

## What "good" looks like

- Offline run: 100% (any miss = plumbing bug in `core.mjs`).
- Live run: field accuracy ≥90% **and zero fabrications** (values invented where the expected value is null) — per PRD §4.3. Fabrication is the disqualifying failure mode, even above 90%.

Simulator/entitlement: with no `GEMINI_API_KEY` the live run prints `SKIP` and exits 2 rather than pretending.
