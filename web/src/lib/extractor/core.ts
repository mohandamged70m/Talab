import { z } from "zod";
import { cleanText, normalizePhoneE164, toWesternDigits } from "@/lib/phone";

export const CONFIDENCE_THRESHOLD = 0.7; // settled OQ6

export const DraftItemSchema = z.object({
  name: z.string().min(1),
  // Floats like 2.0 slip through some model JSON modes; normalizeQuantity rounds.
  quantity: z.union([z.number().positive(), z.string()]).nullable(),
  variant: z.string().nullable(),
});

export const DraftSchema = z.object({
  customer_name: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  items: z.array(DraftItemSchema),
  delivery_notes: z.string().nullable(),
  payment_hint: z.string().nullable(),
  confidence: z.record(z.string(), z.number().min(0).max(1)).default({}),
  missing_fields: z.array(z.string()).default([]),
});
export type Draft = z.infer<typeof DraftSchema>;
export type NormalizedDraft = Omit<Draft, "items" | "confidence"> & {
  items: Array<{ name: string; quantity: number | null; variant: string | null }>;
  confidence: Record<string, number>;
};

export interface NormalizedResult {
  draft: NormalizedDraft;
  phoneE164: string | null;
  highlightedFields: string[];
}

/** Egyptian/Arabic number words a model may return instead of digits. */
const QUANTITY_WORDS: Record<string, number> = {
  واحد: 1, واحدة: 1, اتنين: 2, اثنين: 2, تلاتة: 3, ثلاثة: 3,
  اربعة: 4, أربعة: 4, خمسة: 5, ستة: 6, سبعة: 7, تمانية: 8, ثمانية: 8,
  تسعة: 9, عشرة: 10,
};

function normalizeQuantity(q: number | string | null): number | null {
  if (q == null) return null;
  if (typeof q === "string") {
    const western = toWesternDigits(q) ?? "";
    const digits = western.replace(/[^\d]/g, "");
    if (digits) {
      const n = parseInt(digits, 10);
      return Number.isFinite(n) && n > 0 ? n : null;
    }
    const word = QUANTITY_WORDS[q.trim()];
    return word ?? null;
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
export function validateAndNormalize(raw: unknown): NormalizedResult {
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
    confidence: d.confidence ?? {},
    missing_fields: [...(d.missing_fields ?? [])],
  };

  const missing = new Set(draft.missing_fields);
  for (const f of ["customer_name", "phone", "address", "delivery_notes", "payment_hint"] as const) {
    if (draft[f] == null) missing.add(f);
  }
  if (draft.items.length === 0) missing.add("items");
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
