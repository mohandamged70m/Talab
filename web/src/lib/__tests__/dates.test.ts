import { describe, expect, it } from "vitest";
import { cairoDateKey, cairoDayStartUtc } from "../dates";

describe("cairoDayStartUtc", () => {
  it("winter (+2): Cairo midnight is 22:00 UTC the day before", () => {
    // 2026-01-16 00:30 Cairo = 2026-01-15T22:30Z
    expect(cairoDayStartUtc(new Date("2026-01-15T22:30:00Z")).toISOString()).toBe("2026-01-15T22:00:00.000Z");
    // 2026-01-15 23:30 Cairo = 2026-01-15T21:30Z -> same day start
    expect(cairoDayStartUtc(new Date("2026-01-15T21:30:00Z")).toISOString()).toBe("2026-01-14T22:00:00.000Z");
  });

  it("summer DST (+3): Cairo midnight is 21:00 UTC the day before", () => {
    // 2026-07-16 00:30 Cairo (DST) = 2026-07-15T21:30Z
    expect(cairoDayStartUtc(new Date("2026-07-15T21:30:00Z")).toISOString()).toBe("2026-07-15T21:00:00.000Z");
  });

  it("is idempotent at exactly midnight Cairo", () => {
    const start = cairoDayStartUtc(new Date("2026-01-15T22:00:00Z"));
    expect(cairoDayStartUtc(start).toISOString()).toBe(start.toISOString());
  });

  it("cairoDateKey matches SQL (created_at at time zone 'Africa/Cairo')::date", () => {
    // 22:30 UTC on Jan 15 is already Jan 16 in Cairo (+2).
    expect(cairoDateKey(new Date("2026-01-15T22:30:00Z"))).toBe("2026-01-16");
    expect(cairoDateKey(new Date("2026-01-15T21:59:59Z"))).toBe("2026-01-15");
    // DST (+3): 21:30 UTC on Jul 15 is Jul 16 in Cairo.
    expect(cairoDateKey(new Date("2026-07-15T21:30:00Z"))).toBe("2026-07-16");
    expect(cairoDateKey(new Date("2026-07-15T20:59:59Z"))).toBe("2026-07-15");
  });
});
