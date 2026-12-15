// Live diagnostic: tries Gemini structured-output payload variants against
// the key in .env.local. Run: node scripts/probe-gemini.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const env = {};
for (const l of readFileSync(fileURLToPath(new URL("../.env.local", import.meta.url)), "utf8").split(/\r?\n/)) {
  const m = l.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
}
const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const key = env.GEMINI_API_KEY;
if (!key) { console.log("no GEMINI_API_KEY"); process.exit(1); }

const strOrNull = { anyOf: [{ type: "STRING" }, { type: "NULL" }] };
const SCHEMA_V2 = {
  type: "OBJECT",
  properties: {
    customer_name: strOrNull,
    phone: strOrNull,
    address: strOrNull,
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          quantity: { anyOf: [{ type: "INTEGER" }, { type: "NULL" }] },
          variant: strOrNull,
        },
        required: ["name", "quantity", "variant"],
      },
    },
    delivery_notes: strOrNull,
    payment_hint: strOrNull,
    confidence: {
      type: "OBJECT",
      properties: {
        customer_name: { type: "NUMBER" }, phone: { type: "NUMBER" },
        address: { type: "NUMBER" }, items: { type: "NUMBER" },
        delivery_notes: { type: "NUMBER" }, payment_hint: { type: "NUMBER" },
      },
    },
    missing_fields: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["customer_name", "phone", "address", "items", "delivery_notes", "payment_hint", "confidence", "missing_fields"],
};

const SYS = "Extract a shop order from an Egyptian customer's chat message. Return JSON only per schema. Extract only what is stated; unstated fields are null and listed in missing_fields. Understand Egyptian Arabic and Arabic-Indic digits.";
const TEXT = "أنا سارة 01012345678 عايزة 2 عباية مقاس L، العنوان مدينة نصر شارع الطيران، الدفع كاش عند الاستلام";

async function attempt(label, generationConfig) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYS }] },
      contents: [{ role: "user", parts: [{ text: `Order message:\n${TEXT}` }] }],
      generationConfig,
    }),
  });
  const j = await r.json();
  const text = (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  console.log(`\n== ${label}: HTTP ${r.status}`);
  if (text) { try { console.log(JSON.stringify(JSON.parse(text))); } catch { console.log(text.slice(0, 300)); } }
  else console.log(JSON.stringify(j).slice(0, 400));
  return r.status === 200 && text;
}

const okA = await attempt("A responseSchema+v2", { temperature: 0, responseMimeType: "application/json", responseSchema: SCHEMA_V2 });
if (!okA) {
  await attempt("B responseFormat.text.schema", { temperature: 0, responseFormat: { text: { mimeType: "application/json", schema: SCHEMA_V2 } } });
}
