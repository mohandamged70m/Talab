import { describe, expect, it } from "vitest";
import {
  buildConfirmationMessage,
  buildWhatsAppLink,
  DEFAULT_MESSAGE_TEMPLATES,
  parseMessageTemplates,
  renderMessageTemplate,
  templateKeyForStatus,
} from "../notifier";
import { MAX_AUDIO_BYTES, MAX_IMAGE_BYTES, validateMedia } from "../media";
import { monthKey } from "../usage";
import { arabicError } from "../error-messages";
import { STATUS_FLOW } from "../data/schemas";

describe("notifier", () => {
  it("builds a wa.me link with digits only and encoded text", () => {
    const link = buildWhatsAppLink("+201012345678", "أهلاً");
    expect(link.startsWith("https://wa.me/201012345678?text=")).toBe(true);
    expect(decodeURIComponent(link.split("?text=")[1])).toBe("أهلاً");
  });

  it("confirmation message includes items, total, address", () => {
    const msg = buildConfirmationMessage({
      customerName: "سارة",
      items: [{ name: "عباية", quantity: 2 }],
      total: 500,
      address: "مدينة نصر",
    });
    expect(msg).toContain("سارة");
    expect(msg).toContain("عباية × 2");
    expect(msg).toContain("500 ج.م");
  });
});

describe("message templates", () => {
  it("falls back to defaults for missing or blank values", () => {
    expect(parseMessageTemplates(null)).toEqual(DEFAULT_MESSAGE_TEMPLATES);
    expect(parseMessageTemplates({ shipped: "  " }).shipped).toBe(
      DEFAULT_MESSAGE_TEMPLATES.shipped,
    );
    expect(parseMessageTemplates({ shipped: "وصل قريباً" }).shipped).toBe("وصل قريباً");
  });

  it("drops unknown keys", () => {
    const parsed = parseMessageTemplates({ evil: "x", delivered: "تم التوصيل" });
    expect(parsed).not.toHaveProperty("evil");
    expect(parsed.delivered).toBe("تم التوصيل");
  });

  it("renders placeholders and removes unknown ones", () => {
    const msg = renderMessageTemplate(
      "أهلاً {customer}\n{items}\nالإجمالي: {total} ج.م\n{unknown}",
      {
        customerName: "منى",
        items: [{ name: "فستان", quantity: 2 }],
        total: 700,
      },
    );
    expect(msg).toContain("منى");
    expect(msg).toContain("- فستان × 2");
    expect(msg).toContain("700");
    expect(msg).not.toContain("{unknown}");
  });

  it("maps order status to the right template", () => {
    expect(templateKeyForStatus("shipped")).toBe("shipped");
    expect(templateKeyForStatus("delivered")).toBe("delivered");
    expect(templateKeyForStatus("new")).toBe("confirmed");
    expect(templateKeyForStatus("cancelled")).toBe("confirmed");
  });
});

describe("validateMedia", () => {
  it("accepts images/audio within limits", () => {
    expect(validateMedia("image/png", MAX_IMAGE_BYTES)).toBeNull();
    expect(validateMedia("audio/ogg", MAX_AUDIO_BYTES)).toBeNull();
    expect(validateMedia("image/jpeg; charset=binary", 100)).toBeNull();
  });
  it("rejects oversize and unsupported types", () => {
    expect(validateMedia("image/png", MAX_IMAGE_BYTES + 1)).toBe("image_too_large");
    expect(validateMedia("audio/wav", MAX_AUDIO_BYTES + 1)).toBe("audio_too_large");
    expect(validateMedia("application/pdf", 100)).toBe("unsupported_media_type");
    expect(validateMedia("", 100)).toBe("unsupported_media_type");
  });
});

describe("monthKey", () => {
  it("formats the Cairo month (quota resets at local midnight)", () => {
    expect(monthKey(new Date("2026-12-15T10:00:00Z"))).toBe("2026-12");
    expect(monthKey(new Date("2026-01-05T10:00:00Z"))).toBe("2026-01");
    // 2026-11-30 23:30 UTC is already 1 December in Cairo.
    expect(monthKey(new Date("2026-11-30T23:30:00Z"))).toBe("2026-12");
  });
});

describe("arabicError", () => {
  it("maps known codes and transition prefixes, falls back generically", () => {
    expect(arabicError("invalid_phone")).toContain("رقم الهاتف");
    expect(arabicError("invalid_transition:new->shipped")).toContain("لا يمكن");
    expect(arabicError("order create failed: secret")).not.toContain("secret");
    expect(arabicError(undefined, 500)).toContain("500");
  });
});

describe("Gemini RESPONSE_SCHEMA (live-verified format)", () => {
  it("uses protobuf enum types with anyOf nullability, never type arrays", async () => {
    const { RESPONSE_SCHEMA } = await import("../extractor/prompt");
    const allowed = new Set(["STRING", "NUMBER", "INTEGER", "BOOLEAN", "OBJECT", "ARRAY", "NULL"]);
    const walk = (node: unknown): void => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (node && typeof node === "object") {
        const o = node as Record<string, unknown>;
        if ("type" in o) {
          expect(typeof o.type).toBe("string");
          expect(allowed.has(o.type as string)).toBe(true);
        }
        Object.values(o).forEach(walk);
      }
    };
    walk(RESPONSE_SCHEMA);
  });
});

describe("STATUS_FLOW invariants", () => {
  it("terminal states have no outgoing transitions; shipped can only deliver", () => {
    expect(STATUS_FLOW.delivered).toEqual([]);
    expect(STATUS_FLOW.cancelled).toEqual([]);
    expect(STATUS_FLOW.shipped).toEqual(["delivered"]);
    expect(STATUS_FLOW.new).toContain("preparing");
  });
});
