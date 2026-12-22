import { describe, expect, it } from "vitest";
import {
  ConfirmCaptureInputSchema,
  SellerSetupInputSchema,
  STATUS_FLOW,
} from "../data/schemas";

describe("v2 data schemas", () => {
  it("confirms a capture without accepting a stored total", () => {
    const parsed = ConfirmCaptureInputSchema.parse({
      captureId: "11111111-1111-4111-8111-111111111111",
      items: [{ name: "عباية", quantity: 2, unit_price: 250 }],
      delivery_fee: 30,
    });
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].unit_price).toBe(250);
    expect(parsed.delivery_fee).toBe(30);
    expect(parsed.customer_name).toBeNull();
    expect("total" in parsed).toBe(false);
  });

  it("leaves a missing price null for the server to resolve, keeps explicit 0, rejects negative money", () => {
    const parsed = ConfirmCaptureInputSchema.parse({
      captureId: "11111111-1111-4111-8111-111111111111",
      items: [{ name: "حقيبة" }],
    });
    expect(parsed.items[0].unit_price).toBeNull();
    expect(parsed.delivery_fee).toBe(0);
    const freeItem = ConfirmCaptureInputSchema.parse({
      captureId: "11111111-1111-4111-8111-111111111111",
      items: [{ name: "هدية", unit_price: 0 }],
    });
    expect(freeItem.items[0].unit_price).toBe(0);
    expect(() =>
      ConfirmCaptureInputSchema.parse({
        captureId: "11111111-1111-4111-8111-111111111111",
        delivery_fee: -1,
      }),
    ).toThrow();
    expect(() =>
      ConfirmCaptureInputSchema.parse({
        captureId: "11111111-1111-4111-8111-111111111111",
        items: [{ name: "x", unit_price: -5 }],
      }),
    ).toThrow();
  });

  it("validates seller setup settings", () => {
    const parsed = SellerSetupInputSchema.parse({ name: "  متجر  " });
    expect(parsed.name).toBe("متجر");
    expect(parsed.language).toBe("ar");
    expect(parsed.currency).toBe("EGP");
    expect(() =>
      SellerSetupInputSchema.parse({ name: "x", currency: "egp" }),
    ).toThrow();
  });

  it("terminal statuses have no outgoing transitions", () => {
    expect(STATUS_FLOW.delivered).toEqual([]);
    expect(STATUS_FLOW.cancelled).toEqual([]);
    expect(STATUS_FLOW.new).toEqual(["preparing", "cancelled"]);
  });
});
