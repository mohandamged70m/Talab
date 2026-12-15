// THROWAWAY PROTOTYPE (ticket 02) — the prompt/schema text is the part worth
// lifting into production; the plumbing around it is not.

export const SYSTEM_PROMPT = `You extract a shop order from a customer's chat message for an Egyptian online seller.

Rules:
1. Extract ONLY what is stated. Never invent values. Anything not stated must be null and listed in missing_fields.
2. Return JSON only, exactly matching the schema. No prose, no markdown fences.
3. Understand Egyptian Arabic, Franco-Arabic (Arabizi), mixed Arabic-Indic (٠١٢٣) and Western digits, typos, and informal phrasing.
4. Keep the original wording of the address exactly as written; do not correct street or area names.
5. Quantities stated as words (اتنين، تلاتة) become numbers.
6. confidence: your confidence (0 to 1) per field. Be honest — low confidence on a guessed reading is better than false certainty.
7. payment_hint: e.g. "كاش عند الاستلام" or "فودافون كاش" if stated, else null. delivery_notes: e.g. "الاتصال قبل الوصول" if stated, else null.
8. variant: size/color if stated for that item, else null.`;

// Nullable via type arrays (["string","null"]) — the form the current
// structured-output docs list as supported (research, §5); legacy
// `nullable: true` was not verified there. Confirm at first live run.
export const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    customer_name: { type: ['string', 'null'] },
    phone: { type: ['string', 'null'] },
    address: { type: ['string', 'null'] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          quantity: { type: ['integer', 'null'] },
          variant: { type: ['string', 'null'] },
        },
        required: ['name', 'quantity', 'variant'],
      },
    },
    delivery_notes: { type: ['string', 'null'] },
    payment_hint: { type: ['string', 'null'] },
    confidence: {
      type: 'object',
      properties: {
        customer_name: { type: 'number' },
        phone: { type: 'number' },
        address: { type: 'number' },
        items: { type: 'number' },
        delivery_notes: { type: 'number' },
        payment_hint: { type: 'number' },
      },
    },
    missing_fields: { type: 'array', items: { type: 'string' } },
  },
  required: ['customer_name', 'phone', 'address', 'items', 'delivery_notes', 'payment_hint', 'confidence', 'missing_fields'],
};
