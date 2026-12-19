import { describe, expect, it } from "vitest";
import {
  normalizePaymentMethodCode,
  PaymentStatusSchema,
  UpdateCustomerInputSchema,
} from "../data/schemas";

describe("normalizePaymentMethodCode", () => {
  it("defaults empty hints to COD", () => {
    expect(normalizePaymentMethodCode(null)).toBe("cod");
    expect(normalizePaymentMethodCode("")).toBe("cod");
  });

  it("maps Arabic and English payment wording", () => {
    expect(normalizePaymentMethodCode("كاش عند الاستلام")).toBe("cod");
    expect(normalizePaymentMethodCode("cash on delivery")).toBe("cod");
    expect(normalizePaymentMethodCode("تحويل بنكي")).toBe("transfer");
    expect(normalizePaymentMethodCode("فودافون كاش")).toBe("wallet");
    expect(normalizePaymentMethodCode("نقدي")).toBe("cash");
    expect(normalizePaymentMethodCode("شيء آخر تماماً")).toBe("other");
  });
});

describe("dashboard schemas", () => {
  it("validates payment status and customer tags", () => {
    expect(PaymentStatusSchema.parse("paid")).toBe("paid");
    expect(() => PaymentStatusSchema.parse("half")).toThrow();
    expect(UpdateCustomerInputSchema.parse({ tags: ["VIP", "متكرر"] }).tags).toEqual(["VIP", "متكرر"]);
    expect(() => UpdateCustomerInputSchema.parse({ tags: Array(21).fill("x") })).toThrow();
  });
});
