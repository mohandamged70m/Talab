import { describe, expect, it } from "vitest";
import { manualDraft, validateAndNormalize } from "../extractor/core";

const base = {
  customer_name: "سارة",
  phone: "01012345678",
  address: "مدينة نصر",
  items: [{ name: "عباية", quantity: 2, variant: "L" }],
  delivery_notes: null,
  payment_hint: "كاش عند الاستلام",
  confidence: { phone: 0.9, address: 0.5 },
  missing_fields: [] as string[],
};

describe("validateAndNormalize", () => {
  it("normalizes phone and flags low-confidence fields", () => {
    const r = validateAndNormalize(base);
    expect(r.phoneE164).toBe("+201012345678");
    expect(r.highlightedFields).toEqual(["address"]);
    expect(r.draft.missing_fields).toEqual(["delivery_notes"]);
  });

  it("flags every null scalar and empty items as missing", () => {
    const r = validateAndNormalize({ ...base, customer_name: null, phone: null, address: null, items: [], payment_hint: null });
    for (const f of ["customer_name", "phone", "address", "payment_hint", "items", "delivery_notes"]) {
      expect(r.draft.missing_fields).toContain(f);
    }
  });

  it("converts Arabic number words and digit strings to quantities", () => {
    const r = validateAndNormalize({
      ...base,
      items: [
        { name: "أ", quantity: "تلاتة", variant: null },
        { name: "ب", quantity: "٢", variant: null },
        { name: "ج", quantity: 2.0, variant: null },
      ],
    });
    expect(r.draft.items.map((i) => i.quantity)).toEqual([3, 2, 2]);
  });

  it("drops blank-named items instead of keeping empty lines", () => {
    const r = validateAndNormalize({
      ...base,
      items: [
        { name: "   ", quantity: 1, variant: null },
        { name: "عباية", quantity: 1, variant: null },
      ],
    });
    expect(r.draft.items).toHaveLength(1);
    expect(r.draft.items[0].name).toBe("عباية");
  });

  it("rejects malformed model output outright", () => {
    expect(() => validateAndNormalize({ nope: true })).toThrow();
    expect(() => validateAndNormalize(null)).toThrow();
  });
});

describe("manualDraft", () => {
  it("is empty with all fields missing", () => {
    const r = manualDraft();
    expect(r.draft.items).toEqual([]);
    expect(r.phoneE164).toBeNull();
    expect(r.draft.missing_fields).toContain("items");
    expect(r.draft.missing_fields).toContain("phone");
  });
});
