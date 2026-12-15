// THROWAWAY PROTOTYPE (ticket 02) — two adapters behind the same Extractor
// interface `extract(inputText) -> rawDraft object` (unvalidated model output).
//  - annotated: returns the golden case's annotated raw draft. Tests ONLY the
//    contract plumbing (Zod + normalization + missing_fields derivation).
//    Its "accuracy" numbers are pipeline fidelity, NOT extraction quality.
//  - gemini: real model via the Gemini API. Requires GEMINI_API_KEY.
import { SYSTEM_PROMPT, RESPONSE_SCHEMA } from './prompt.mjs';

/** Fake adapter for offline plumbing verification. */
export function annotatedAdapter(caseObj) {
  return async (_inputText) => structuredClone(caseObj.rawDraft);
}

/** Live Gemini adapter. Default model per docs/research/gemini-extraction-limits.md
 *  (15 Dec 2026): gemini-3.5-flash-lite (structured extraction at scale, $0.30/$2.50
 *  per 1M paid); escalation candidate gemini-4-hydrogen via GEMINI_MODEL.
 *  NOTE: current docs mark the legacy `responseSchema` field name "not verified"
 *  (they document responseFormat.text.schema / response_json_schema) — confirm
 *  against the API reference for your SDK version at first live run. */
export function geminiAdapter({ apiKey, model } = {}) {
  const key = apiKey ?? process.env.GEMINI_API_KEY;
  const modelName = model ?? process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';
  if (!key) throw new Error('GEMINI_API_KEY is not set — live eval skipped (see README).');
  return async (inputText) => {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        signal: AbortSignal.timeout(25_000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: `Order message:\n${inputText}` }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
      },
    );
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${await res.text()}`);
    const json = await res.json();
    const text = (json?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
    return JSON.parse(text);
  };
}
