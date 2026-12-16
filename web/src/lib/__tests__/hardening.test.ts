import { describe, expect, it } from "vitest";
import { mediaKindOf, sniffMediaMime, validateMedia } from "../media";
import { rateLimit } from "../rate-limit";
import { readJsonCapped } from "../request-body";

function bytes(...b: number[]): Uint8Array {
  return new Uint8Array(b);
}

describe("sniffMediaMime", () => {
  it("detects image and audio signatures", () => {
    expect(sniffMediaMime(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffMediaMime(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffMediaMime(bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61))).toBe("image/gif");
    expect(sniffMediaMime(new TextEncoder().encode("RIFF0000WEBP"))).toBe("image/webp");
    expect(sniffMediaMime(new TextEncoder().encode("RIFF0000WAVE"))).toBe("audio/wav");
    expect(sniffMediaMime(new TextEncoder().encode("OggS0000"))).toBe("audio/ogg");
    expect(sniffMediaMime(bytes(0x1a, 0x45, 0xdf, 0xa3, 0x01))).toBe("audio/webm");
    expect(sniffMediaMime(new TextEncoder().encode("0000ftypM4A "))).toBe("audio/mp4");
    expect(sniffMediaMime(new TextEncoder().encode("ID3\u0004"))).toBe("audio/mpeg");
  });

  it("rejects unknown/empty bytes", () => {
    expect(sniffMediaMime(bytes())).toBeNull();
    expect(sniffMediaMime(bytes(0x00, 0x01, 0x02, 0x03))).toBeNull();
  });

  it("maps detected MIME to the right upload family", () => {
    expect(mediaKindOf(sniffMediaMime(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))!)).toBe("image");
    expect(mediaKindOf(sniffMediaMime(bytes(0x1a, 0x45, 0xdf, 0xa3, 0x01))!)).toBe("audio");
  });
});

describe("validateMedia empty files", () => {
  it("rejects zero-byte files", () => {
    expect(validateMedia("image/png", 0)).toBe("file_missing");
  });
});

describe("rateLimit", () => {
  it("allows up to the limit then blocks with a retry hint", () => {
    const key = `test:${Math.random()}`;
    expect(rateLimit(key, 2, 1000).ok).toBe(true);
    expect(rateLimit(key, 2, 1000).ok).toBe(true);
    const blocked = rateLimit(key, 2, 1000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
  });
});

describe("readJsonCapped", () => {
  it("parses small JSON and rejects oversized bodies", async () => {
    const ok = await readJsonCapped(
      new Request("http://x", { method: "POST", body: JSON.stringify({ text: "hi" }) }),
      64,
    );
    expect(ok).toEqual({ ok: true, value: { text: "hi" } });

    const big = await readJsonCapped(
      new Request("http://x", { method: "POST", body: JSON.stringify({ text: "x".repeat(200) }) }),
      64,
    );
    expect(big).toEqual({ ok: false, tooLarge: true });

    const bad = await readJsonCapped(
      new Request("http://x", { method: "POST", body: "not json" }),
      64,
    );
    expect(bad).toEqual({ ok: false, tooLarge: false });
  });
});
