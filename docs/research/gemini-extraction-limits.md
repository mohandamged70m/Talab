# Gemini API — Flash-tier models for text/image/audio extraction

**As of:** 15 December 2026
**Scope:** Primary sources only — Google AI / Gemini API documentation on `ai.google.dev` (model pages, pricing, rate limits, billing, tokens, structured output, audio, files). Every factual claim below carries a citation URL. Claims that could not be verified on a primary source are marked **not verified** rather than guessed.
**Use case assessed:** structured JSON extraction (order data) from text + image + audio input, small pilot of ~200 orders/month/business.

## TL;DR recommendation

- **Start with `gemini-3.5-flash-lite`** for the pilot extraction workload: Google positions it for "translation, summarization, and structured JSON extraction at scale" and "simple data extraction" where latency and API cost are the primary constraints, it accepts text/image/video/audio/PDF in and text out, and it supports structured outputs. Sources: [Choosing a model](https://ai.google.dev/gemini-api/docs/choosing-a-model), [Gemini 3.5 Flash-Lite model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite).
- **Evaluate `gemini-4-hydrogen` in parallel as the escalation model**: it is Google's current default general-purpose (fast-tier) model and the recommended upgrade target from `gemini-3.8-flash` / `gemini-3.6-flash` / `gemini-3-flash-preview`; it also accepts text/image/audio and supports structured outputs, but costs 5× more per input token than Flash-Lite. Sources: [Latest Gemini models](https://ai.google.dev/gemini-api/docs/latest-model), [Choosing a model — upgrade paths](https://ai.google.dev/gemini-api/docs/choosing-a-model), [Gemini 4 Hydrogen model page](https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen).
- **Do not start new work on `gemini-3.8-flash` / `gemini-3.6-flash`** unless you have a specific reason: both remain available and support structured outputs, but Google labels 3.6 Flash "previous-generation" (newest Flash is 3.8) and its upgrade table routes 3.8/3.6 Flash users to `gemini-4-hydrogen`. Sources: [Gemini 3.6 Flash model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash), [Gemini 3.8 Flash model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash), [Choosing a model — upgrade paths](https://ai.google.dev/gemini-api/docs/choosing-a-model).
- **Free-tier per-model RPM/RPD/TPM numbers are not verified** in the public docs (see §2): the rate-limits page publishes tables only for specialized models and defers general-model limits to the signed-in AI Studio dashboard. Check your project's values in AI Studio before relying on the free tier for the pilot. Source: [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits).

## 1. Flash-tier models available/recommended for structured JSON + text/image/audio

Google's current lineup splits the old "Flash" role across two recommended models, plus still-available named Flash models:

| Model | Status / positioning (primary source) | Text+Image+Audio in | Structured outputs |
|---|---|---|---|
| `gemini-3.5-flash-lite` | "High-volume and low-cost" pick on the Latest models page; "fastest, lowest-cost general model … structured JSON extraction at scale" — [Latest Gemini models](https://ai.google.dev/gemini-api/docs/latest-model), [Choosing a model](https://ai.google.dev/gemini-api/docs/choosing-a-model) | Yes — inputs Text, Image, Video, Audio, PDF; output Text — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) | Supported — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite), [structured-output model-support table](https://ai.google.dev/gemini-api/docs/generate-content/structured-output) |
| `gemini-4-hydrogen` | "Default general-purpose" and "Start with `gemini-4-hydrogen` for fast, dependable … multimodal knowledge work" — [Latest Gemini models](https://ai.google.dev/gemini-api/docs/latest-model) | Yes — inputs Text, Image, Video, Audio, Documents; output Text — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen) | Supported — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen) |
| `gemini-3.8-flash` | "Our most intelligent Flash model" but listed under Gemini 3 as previous-generation; upgrade target is `gemini-4-hydrogen` — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash), [Choosing a model](https://ai.google.dev/gemini-api/docs/choosing-a-model) | Yes — inputs Text, Image, Video, Audio, PDF; output Text — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash) | Supported — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash) |
| `gemini-3.6-flash` | "Previous-generation Flash model that remains available for production use. For our newest Flash model, see Gemini 3.8 Flash" — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash) | Yes — inputs Text, Image, Video, Audio, PDF; output Text — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash) | Supported — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash) |
| `gemini-3.1-flash-lite` | Available, but its recommended upgrade is `gemini-3.5-flash-lite` — [Choosing a model](https://ai.google.dev/gemini-api/docs/choosing-a-model) | Yes (per pricing modality split, see §3) — [Pricing](https://ai.google.dev/gemini-api/docs/pricing) | Supported — [structured-output model-support table](https://ai.google.dev/gemini-api/docs/generate-content/structured-output) |
| `gemini-2.5-flash` | Deprecated: "no longer available to select in Google AI Studio. API requests … automatically route to … `gemini-3.5-flash-lite`" — [Models](https://ai.google.dev/gemini-api/docs/models) | — | — |
| `gemini-2.5-flash-lite` | Not deprecated, but "For any new projects, use our latest models: Gemini 4 Hydrogen or 3.5 Flash-Lite" — [Models](https://ai.google.dev/gemini-api/docs/models) | — | Supported per model-support table — [structured output](https://ai.google.dev/gemini-api/docs/generate-content/structured-output) |
| `gemini-2.0-flash` / `gemini-2.0-flash-lite` | Listed under "Previous models … deprecated and have been shut down" — [Models](https://ai.google.dev/gemini-api/docs/models) | — | — |

Context/output limits for the main candidates (input / output): `gemini-3.5-flash-lite` 1,048,576 / 65,536 — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite); `gemini-3.8-flash` 1,048,576 / 65,536 — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash); `gemini-4-hydrogen` 1,048,576 unified context, 65,536 default synchronous output / up to 1,048,576 with long decode — [model page](https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen).

How structured JSON is requested today (both APIs documented):

- **generateContent API:** set `response_mime_type: "application/json"` plus a JSON schema (`response_json_schema` in SDKs; `responseFormat.text.schema` in REST). The docs' worked examples use `gemini-4-hydrogen` with exactly this configuration. Note: the legacy field name `responseSchema` was **not verified** on the current generateContent structured-output page fetched for this research — check the API reference for your SDK version before relying on it. Source: [Structured outputs (generateContent)](https://ai.google.dev/gemini-api/docs/generate-content/structured-output).
- **Interactions API:** configure `response_format` of type `text` with `mime_type: "application/json"` and a `schema` field. Source: [Structured outputs (Interactions)](https://ai.google.dev/gemini-api/docs/structured-output).

## 2. Free tier: per-model limits and credit card

### Per-model RPM / RPD / TPM — not verified from public docs

- The rate-limits page states limits are measured in RPM, TPM (input), and RPD, are applied per project (not per API key), RPD resets at midnight Pacific time, and limits vary by model and tier. Source: [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits).
- For general-purpose models the same page does **not** publish per-model numbers; it says "Rate limits depend on a variety of factors (such as your usage tier) and can be viewed in Google AI Studio" and "Specified rate limits are not guaranteed and actual capacity may vary," linking to the signed-in AI Studio rate-limit dashboard. Per-model free-tier RPM/RPD/TPM for `gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-3.8-flash`, and `gemini-3.6-flash` are therefore **not verified** here — read them from your own project at [aistudio.google.com/rate-limit](https://aistudio.google.com/rate-limit). Source: [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits).
- The page does publish tables for some specialized models only (e.g., Gemini Transcribe 1 free: 30 RPM / 100,000 TPM / 300 RPD). Those are not the Flash extraction models and should not be extrapolated. Source: [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits).
- What is verified: on the free tier the listed Flash models are "Free of charge" for input and output tokens, and free-tier content is "used to improve our products" (paid tier: not used). Sources: [Pricing](https://ai.google.dev/gemini-api/docs/pricing), [Gemini 3.5 Flash-Lite pricing](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite#pricing).

### Credit card required?

- **For the free tier, no billing setup is described as required.** Free-tier qualification is an "Active project or free trial" (some projects need verification), and "New accounts begin on the Free Tier." Whether Google may ask for a payment method during account verification in your region is **not verified** on the billing page. Source: [Billing](https://ai.google.dev/gemini-api/docs/billing).
- **For paid Tier 1 you must set up billing**: link a billing account and prepay a minimum of $5 of credits (Prepay plan); billing setup asks you to "fill in or confirm your contact information and payment method." Sources: [Billing — set up billing](https://ai.google.dev/gemini-api/docs/billing), [Billing — buy credits](https://ai.google.dev/gemini-api/docs/billing).

## 3. Paid pricing (Standard tier, per 1M tokens, USD)

| Model | Input | Output (incl. thinking tokens) | Source |
|---|---|---|---|
| `gemini-3.5-flash-lite` | $0.30 (text / image / video / audio — single rate, audio included) | $2.50 | [Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite), [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite#pricing) |
| `gemini-4-hydrogen` | $1.50 (flat; no modality split listed) | $7.50 | [Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-4-hydrogen), [model page](https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen#pricing) |
| `gemini-3.8-flash` | $0.75 through 31 Dec 2026, then $1.50 from 1 Jan 2027 | $3.75 through 31 Dec 2026, then $7.50 from 1 Jan 2027 | [Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash), [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash#pricing) |
| `gemini-3.6-flash` | $0.75 through 31 Dec 2026, then $1.50 from 1 Jan 2027 | $3.75 through 31 Dec 2026, then $7.50 from 1 Jan 2027 | [Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.6-flash), [model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash#pricing) |
| `gemini-3.1-flash-lite` (reference) | $0.25 (text/image/video), $0.50 (audio) | $1.50 | [Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite) |

Notes: Batch/Flex tiers are ~50% of Standard for these models (e.g., Flash-Lite Batch $0.15 / $1.25; Hydrogen Batch $0.75 / $3.75) — [Pricing](https://ai.google.dev/gemini-api/docs/pricing). Output prices include thinking tokens — [Pricing](https://ai.google.dev/gemini-api/docs/pricing).

## 4. Limits relevant to a ~200 orders/month/business pilot

**Volume math:** 200 orders/month ≈ 7 orders/day on average — trivial against any plausible daily cap, but burstiness (many orders in one minute) and the unverified free-tier RPD/RPM (§2) are the real unknowns. Treat "fits free tier" as **not verified** until you read your project's limits in AI Studio. Sources: [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [Billing — view quota in AI Studio](https://ai.google.dev/gemini-api/docs/billing).

**Token costs of media inputs** (tokenization rules — [Tokens](https://ai.google.dev/gemini-api/docs/tokens)):

- Images: ≤384 px in both dimensions = 258 tokens; larger images are tiled into 768×768 px tiles at 258 tokens each. Source: [Tokens — images](https://ai.google.dev/gemini-api/docs/tokens#images).
- Audio: 32 tokens/second (1 minute = 1,920 tokens). Source: [Tokens — multimodal](https://ai.google.dev/gemini-api/docs/tokens#multimodal-tokens), [Audio understanding — technical details](https://ai.google.dev/gemini-api/docs/audio-understanding#technical-details).

Derived per-unit input cost (arithmetic on the cited rates above — my calculation, not a Google claim):

| Input unit | `gemini-3.5-flash-lite` @ $0.30/1M | `gemini-4-hydrogen` @ $1.50/1M |
|---|---|---|
| 1 minute of audio (1,920 tok) | $0.000576 | $0.00288 |
| 1 image tile / small image (258 tok) | $0.0000774 | $0.000387 |

Illustrative pilot cost (my arithmetic, assuming per order: 1 min audio + one 4-tile image + 500 output tokens): ≈ $0.0021/order on Flash-Lite (~$0.43 per 200 orders) vs ≈ $0.0082/order on Hydrogen (~$1.64 per 200 orders), at Standard paid rates in §3. Your real payload will differ; use `countTokens` / response `usage` to measure. Source for counting: [Tokens](https://ai.google.dev/gemini-api/docs/tokens).

**Audio/file limits:**

- Max audio length 9.5 hours per prompt; audio downsampled to 16 Kbps, multi-channel combined to single channel. Source: [Audio understanding](https://ai.google.dev/gemini-api/docs/audio-understanding#technical-details).
- Inline audio: maximum total request size 20 MB (including prompt and all files); use the Files API for larger files. Source: [Audio understanding — inline audio](https://ai.google.dev/gemini-api/docs/audio-understanding#inline-audio).
- Files API: per-file maximum 2 GB, up to 20 GB stored per project, files stored 48 hours, no cost for the Files API itself; always use Files API when total request size exceeds 100 MB (PDF limit 50 MB). Sources: [Files API — usage information](https://ai.google.dev/gemini-api/docs/files), [Files API — upload](https://ai.google.dev/gemini-api/docs/files#upload-audio).
- Supported audio MIME types include WAV, MP3, AIFF, AAC, OGG, FLAC, MPEG, M4A, L16, Opus, ALAW, MULAW, WebM. Source: [Audio understanding — supported formats](https://ai.google.dev/gemini-api/docs/audio-understanding#supported-formats).

**Paid-tier guardrails:** Tier 1 (set up billing + ≥$5 Prepay) carries a $250 monthly billing-account spend cap and a $10 per-10-minutes spend-based rate limit — both far above pilot spend. Sources: [Billing — tiers/spend caps](https://ai.google.dev/gemini-api/docs/billing), [Rate limits — spend-based limits](https://ai.google.dev/gemini-api/docs/rate-limits).
**Data-use consideration:** free-tier content is used to improve Google's products; paid-tier content is not — relevant if order audio/images are customer data. Source: [Pricing](https://ai.google.dev/gemini-api/docs/pricing).

## 5. Structured output support details / schema restrictions

- Supported `type` values: `string`, `number`, `integer`, `boolean`, `object`, `array`, and `null` (via type arrays such as `["string", "null"]`); `title`/`description` are descriptive guides. Source: [Structured outputs (Interactions)](https://ai.google.dev/gemini-api/docs/structured-output#json-schema-support), [Structured outputs (generateContent)](https://ai.google.dev/gemini-api/docs/generate-content/structured-output#json-schema-support).
- Supported type-specific properties include, for objects: `properties`, `required`, `additionalProperties`; for strings: `enum`, `format`; for numbers/integers: `enum`, `minimum`, `maximum`; for arrays: `items`, `prefixItems`, `minItems`, `maxItems`. Source: [Structured outputs (generateContent)](https://ai.google.dev/gemini-api/docs/generate-content/structured-output#type-specific-properties).
- **Subset, not full JSON Schema:** "Not all JSON Schema features are supported" / unsupported properties are ignored by the model. Sources: [Structured outputs (Interactions) — limitations](https://ai.google.dev/gemini-api/docs/structured-output#limitations), [Structured outputs (generateContent) — limitations](https://ai.google.dev/gemini-api/docs/generate-content/structured-output#limitations).
- **Unenforced constraints** (stripped/ignored during constrained decoding; validate in app code): `minLength`, `maxLength`, `minProperties`, `maxProperties`, `uniqueItems`, `contains`, `minContains`, `maxContains` (and snake_case variants). `minItems`/`maxItems` **are** enforced. Source: [Structured outputs (Interactions) — limitations](https://ai.google.dev/gemini-api/docs/structured-output#limitations).
- **Complexity ceiling:** schemas compile to a state machine with limits on total states, branching, and nesting depth; oversized schemas are rejected with `400 INVALID_ARGUMENT`. Mitigations: move rules into `description`s, flatten nesting, bound recursion, mark fields `required` + nullable instead of optional, trim enums/`anyOf`, shorten property names, drop array/numeric bounds. Source: [Structured outputs (generateContent) — simplifying complex schemas](https://ai.google.dev/gemini-api/docs/generate-content/structured-output#simplifying-complex-schemas).
- **Semantics not guaranteed:** structured output guarantees syntactically valid JSON matching the schema, not semantic correctness — Google's best practice is to always validate values in application code. Source: [Structured outputs (generateContent) — best practices](https://ai.google.dev/gemini-api/docs/generate-content/structured-output#best-practices).
- Output keys are produced in schema key order. Source: [Structured outputs (generateContent)](https://ai.google.dev/gemini-api/docs/generate-content/structured-output#json-schema-support).
- Combining structured outputs with tools (search, URL context, code execution, file search, function calling) is in preview for Gemini 4 and Gemini 3 series models including `gemini-4-hydrogen` and `gemini-3.8-flash`. Source: [Structured outputs (generateContent) — with tools](https://ai.google.dev/gemini-api/docs/generate-content/structured-output#structured-outputs-with-tools).

## Not verified (explicit)

- Per-model free-tier RPM/RPD/TPM for the general Flash/Hydrogen models — not published in the public rate-limits docs; only in the signed-in AI Studio dashboard. [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- Whether a payment method can be demanded during free-tier account verification in a given region — not stated on the billing page. [Billing](https://ai.google.dev/gemini-api/docs/billing)
- Continued acceptance of the legacy `responseSchema` field name on the current generateContent API — not shown on the current structured-output page (which documents `response_json_schema` / `responseFormat.text.schema`). [Structured outputs (generateContent)](https://ai.google.dev/gemini-api/docs/generate-content/structured-output)
- Extraction accuracy/quality on your order formats — no primary source can verify this; it requires your own evaluation against the §1 candidates.

## Sources

- Models / latest / choosing: [Models](https://ai.google.dev/gemini-api/docs/models) · [Latest Gemini models](https://ai.google.dev/gemini-api/docs/latest-model) · [Choosing a model](https://ai.google.dev/gemini-api/docs/choosing-a-model)
- Model pages: [3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) · [4 Hydrogen](https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen) · [3.8 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash) · [3.6 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash)
- [Pricing](https://ai.google.dev/gemini-api/docs/pricing) · [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) · [Billing](https://ai.google.dev/gemini-api/docs/billing)
- [Tokens](https://ai.google.dev/gemini-api/docs/tokens) · [Audio understanding](https://ai.google.dev/gemini-api/docs/audio-understanding) · [Files API](https://ai.google.dev/gemini-api/docs/files)
- [Structured outputs (generateContent)](https://ai.google.dev/gemini-api/docs/generate-content/structured-output) · [Structured outputs (Interactions)](https://ai.google.dev/gemini-api/docs/structured-output)
