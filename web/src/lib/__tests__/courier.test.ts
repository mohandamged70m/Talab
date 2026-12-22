import { describe, expect, it } from "vitest";
import { BOSTA_HEADERS, bostaRow } from "../courier";

describe("Bosta demo export", () => {
  it("keeps a stable header set", () => {
    expect(BOSTA_HEADERS).toHaveLength(8);
    expect(BOSTA_HEADERS).toContain("Receiver Phone");
    expect(BOSTA_HEADERS).toContain("COD Amount");
  });

  it("maps an order to a row in header order", () => {
    const row = bostaRow({
      reference: "abc12345",
      customerName: "سارة",
      phone: "+201012345678",
      address: "مدينة نصر",
      cod: 500,
      items: "عباية × 2",
      notes: null,
      deliveryDate: "2026-12-22",
    });
    expect(row).toHaveLength(BOSTA_HEADERS.length);
    expect(row[0]).toBe("abc12345");
    expect(row[1]).toBe("سارة");
    expect(row[4]).toBe("500");
    expect(row[6]).toBe("");
    expect(row[7]).toBe("2026-12-22");
  });

  it("fills missing optional values with empty strings", () => {
    const row = bostaRow({
      reference: "x",
      customerName: null,
      phone: null,
      address: null,
      cod: 0,
      items: "",
      notes: null,
      deliveryDate: null,
    });
    expect(row.every((v) => typeof v === "string")).toBe(true);
    expect(row[1]).toBe("");
    expect(row[5]).toBe("");
  });
});
