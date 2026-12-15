// THROWAWAY PROTOTYPE (ticket 02) — pure logic worth lifting into the real
// Extractor module: Zod schema, digit/phone normalization, null-correctness
// plumbing (missing_fields derived from nulls), confidence flagging.
import { z } from 'zod';

export const CONFIDENCE_THRESHOLD = 0.7; // settled OQ6

export const DraftSchema = z.object({
  customer_name: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  items: z.array(
    z.object({
      name: z.string().min(1),
      quantity: z.union([z.number().int().positive(), z.string()]).nullable(),
      variant: z.string().nullable(),
    }),
  ),
  delivery_notes: z.string().nullable(),
  payment_hint: z.string().nullable(),
  confidence: z.record(z.number().min(0).max(1)).default({}),
  missing_fields: z.array(z.string()).default([]),
});

/** Arabic-Indic (٠-٩) and Eastern Arabic (۰-۹) digits -> Western digits. */
export function toWesternDigits(s) {
  if (s == null) return s;
  return String(s)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function cleanText(s) {
  if (s == null) return null;
  const t = toWesternDigits(s).replace(/\s+/g, ' ').trim();
  return t === '' ? null : t;
}

/** -> "+20" E.164 string, or null if absent/invalid Egyptian mobile (1xxxxxxxxx national). */
export function normalizePhoneE164(raw) {
  if (raw == null) return null;
  let d = toWesternDigits(String(raw)).replace(/[^\d+]/g, '');
  if (d.startsWith('+20')) d = d.slice(3);
  else if (d.startsWith('0020')) d = d.slice(4);
  else if (d.startsWith('20') && d.length === 12) d = d.slice(2);
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('0')) d = d.slice(1); // trunk 0
  return /^1\d{9}$/.test(d) ? `+20${d}` : null;
}

function normalizeQuantity(q) {
  if (q == null) return null;
  if (typeof q === 'string') {
    const n = parseInt(toWesternDigits(q).replace(/[^\d]/g, ''), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return q;
}

/**
 * Validate raw model output with Zod, then normalize.
 * Returns { draft, phoneE164, highlightedFields }.
 * Invariants enforced here (not trusted to the model):
 *  - every null scalar field appears in missing_fields
 *  - empty items array appears in missing_fields as "items"
 *  - fields with confidence < 0.7 are listed in highlightedFields
 */
export function validateAndNormalize(raw) {
  const d = DraftSchema.parse(raw);
  const draft = {
    customer_name: cleanText(d.customer_name),
    phone: cleanText(d.phone),
    address: cleanText(d.address),
    items: d.items.map((i) => ({
      name: cleanText(i.name),
      quantity: normalizeQuantity(i.quantity),
      variant: cleanText(i.variant),
    })),
    delivery_notes: cleanText(d.delivery_notes),
    payment_hint: cleanText(d.payment_hint),
    confidence: d.confidence ?? {},
    missing_fields: [...(d.missing_fields ?? [])],
  };

  const scalarFields = ['customer_name', 'phone', 'address', 'delivery_notes', 'payment_hint'];
  const missing = new Set(draft.missing_fields);
  for (const f of scalarFields) if (draft[f] == null) missing.add(f);
  if (draft.items.length === 0) missing.add('items');
  draft.missing_fields = [...missing];

  const phoneE164 = normalizePhoneE164(draft.phone);
  const highlightedFields = Object.entries(draft.confidence)
    .filter(([, v]) => v < CONFIDENCE_THRESHOLD)
    .map(([k]) => k);

  return { draft, phoneE164, highlightedFields };
}
