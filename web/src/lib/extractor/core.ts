import { z } from "zod";
import { cleanText, normalizePhoneE164, toWesternDigits } from "@/lib/phone";

export const CONFIDENCE_THRESHOLD = 0.7; // settled OQ6

export const FIELD_NAMES = [
  "customer_name",
  "phone",
  "address",
  "items",
  "delivery_notes",
  "payment_hint",
] as const;
export type FieldName = (typeof FIELD_NAMES)[number];
const FIELD_NAME_SET = new Set<string>(FIELD_NAMES);

export const DraftItemSchema = z.object({
  name: z.string().min(1),
  // Floats like 2.0 slip through some model JSON modes; normalizeQuantity rounds.
  quantity: z.union([z.number().positive(), z.string()]).nullable().default(null),
  variant: z.string().nullable().default(null),
});

export const DraftSchema = z.object({
  customer_name: z.string().nullable().default(null),
  phone: z.string().nullable().default(null),
  address: z.string().nullable().default(null),
  items: z.array(DraftItemSchema).default([]),
  delivery_notes: z.string().nullable().default(null),
  payment_hint: z.string().nullable().default(null),
  confidence: z.record(z.string(), z.number().min(0).max(1)).default({}),
  missing_fields: z.array(z.string()).default([]),
});
export type Draft = z.infer<typeof DraftSchema>;
export type NormalizedDraft = Omit<Draft, "items" | "confidence" | "missing_fields"> & {
  items: Array<{ name: string; quantity: number | null; variant: string | null }>;
  confidence: Record<string, number>;
  missing_fields: FieldName[];
};

export interface NormalizedResult {
  draft: NormalizedDraft;
  phoneE164: string | null;
  highlightedFields: string[];
}

/** Egyptian/Arabic number words a model may return instead of digits. */
const QUANTITY_WORDS: Record<string, number> = {
  واحد: 1, واحدة: 1,
  اتنين: 2, إتنين: 2, اثنين: 2, تنين: 2,
  تلاتة: 3, تلاته: 3, ثلاثة: 3, ثلاثه: 3,
  اربعة: 4, أربعة: 4, اربعه: 4,
  خمسة: 5, خمسه: 5,
  ستة: 6, سته: 6,
  سبعة: 7, سبعه: 7,
  تمانية: 8, ثمانية: 8,
  تسعة: 9, تسعه: 9,
  عشرة: 10, عشره: 10,
};

function normalizeQuantityWord(word: string): number | null {
  const cleaned = word.replace(/[\u064B-\u065F\u0670\u0640]/g, "").trim();
  return QUANTITY_WORDS[cleaned] ?? QUANTITY_WORDS[word.trim()] ?? null;
}

function normalizeQuantity(q: number | string | null): number | null {
  if (q == null) return null;
  if (typeof q === "string") {
    const western = toWesternDigits(q) ?? "";
    // Take the first numeric token only: "1.5" rounds to 2, "2-3" reads 2,
    // "٢ عبايات" reads 2 — never concatenate digits from separate numbers.
    const match = western.match(/\d+(?:[.,]\d+)?/);
    if (match) {
      const n = Math.round(Number(match[0].replace(",", ".")));
      return Number.isFinite(n) && n > 0 ? n : null;
    }
    return normalizeQuantityWord(q);
  }
  const n = Math.round(q);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Validate raw model output with Zod, then normalize. Invariants enforced
 * here (never trusted to the model): every null scalar lands in
 * missing_fields; an empty items list lands as "items"; confidence < 0.7
 * is flagged for review highlighting.
 */
const SCHEMA_KEYS = new Set([
  ...FIELD_NAMES,
  "confidence",
  "missing_fields",
]);

export function validateAndNormalize(raw: unknown): NormalizedResult {
  // Defaults rescue partial model JSON, but an unrelated object (no schema
  // keys at all) is malformed output and must not silently become a draft.
  if (
    raw == null ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    !Object.keys(raw).some((k) => SCHEMA_KEYS.has(k))
  ) {
    throw new Error("invalid_extraction_shape");
  }
  const d = DraftSchema.parse(raw);
  const draft: NormalizedDraft = {
    customer_name: cleanText(d.customer_name),
    phone: cleanText(d.phone),
    address: cleanText(d.address),
    // Drop blank-named lines (whitespace-only names pass min(1) but clean to null).
    items: d.items
      .map((i) => ({
        name: cleanText(i.name),
        quantity: normalizeQuantity(i.quantity),
        variant: cleanText(i.variant),
      }))
      .filter((i): i is { name: string; quantity: number | null; variant: string | null } => i.name != null),
    delivery_notes: cleanText(d.delivery_notes),
    payment_hint: cleanText(d.payment_hint),
    confidence: Object.fromEntries(
      Object.entries(d.confidence ?? {}).filter(([k]) => FIELD_NAME_SET.has(k)),
    ),
    missing_fields: (d.missing_fields ?? []).filter((f): f is FieldName => FIELD_NAME_SET.has(f)),
  };

  const missing = new Set<FieldName>(draft.missing_fields);
  for (const f of ["customer_name", "phone", "address", "delivery_notes", "payment_hint"] as const) {
    if (draft[f] == null) missing.add(f);
    else missing.delete(f);
  }
  if (draft.items.length === 0) missing.add("items");
  else missing.delete("items");
  draft.missing_fields = [...missing];

  return {
    draft,
    phoneE164: normalizePhoneE164(draft.phone),
    highlightedFields: Object.entries(draft.confidence)
      .filter(([, v]) => v < CONFIDENCE_THRESHOLD)
      .map(([k]) => k),
  };
}

/** Draft used when AI is unavailable — everything empty, owner fills it in. */
export function manualDraft(): NormalizedResult {
  return validateAndNormalize({
    customer_name: null,
    phone: null,
    address: null,
    items: [],
    delivery_notes: null,
    payment_hint: null,
    confidence: {},
    missing_fields: [],
  });
}
