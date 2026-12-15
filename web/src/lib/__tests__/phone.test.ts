import { describe, expect, it } from "vitest";
import { escapeSearchTerm, normalizePhoneE164, phoneSearchDigits, toWesternDigits } from "../phone";

describe("normalizePhoneE164", () => {
  it("accepts national, +20, 0020, and 20-prefixed forms", () => {
    expect(normalizePhoneE164("01012345678")).toBe("+201012345678");
    expect(normalizePhoneE164("+20 101 234 5678")).toBe("+201012345678");
    expect(normalizePhoneE164("00201012345678")).toBe("+201012345678");
    expect(normalizePhoneE164("201012345678")).toBe("+201012345678");
  });

  it("converts Arabic-Indic digits", () => {
    expect(normalizePhoneE164("٠١٠١٢٣٤٥٦٧٨")).toBe("+201012345678");
  });

  it("rejects landlines, short, and non-Egyptian numbers", () => {
    expect(normalizePhoneE164("0223456789")).toBeNull();
    expect(normalizePhoneE164("010123")).toBeNull();
    expect(normalizePhoneE164("+15551234567")).toBeNull();
    expect(normalizePhoneE164(null)).toBeNull();
    expect(normalizePhoneE164("")).toBeNull();
  });
});

describe("search helpers", () => {
  it("phoneSearchDigits keeps western digits only", () => {
    expect(phoneSearchDigits("+20 ١٠١٢٣")).toBe("2010123");
    expect(phoneSearchDigits("سارة")).toBe("");
  });

  it("escapeSearchTerm strips PostgREST metacharacters", () => {
    expect(escapeSearchTerm("a%b,c(d)*e!")).toBe("a b c d e");
    expect(escapeSearchTerm("سارة أحمد")).toBe("سارة أحمد");
  });

  it("toWesternDigits handles both Arabic digit blocks", () => {
    expect(toWesternDigits("١٢٣۴۵۶")).toBe("123456");
  });
});
