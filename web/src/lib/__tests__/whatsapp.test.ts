import { describe, expect, it } from "vitest";
import {
  composeCaptureText,
  isDirectChatJid,
  jidUser,
  phoneFromJid,
  WHATSAPP_HEARTBEAT_STALE_MS,
  whatsappConnectionState,
  whatsappQrCode,
  WhatsAppStatusPayloadSchema,
  WhatsAppTextPayloadSchema,
  withSenderNameFallback,
} from "../whatsapp";

describe("WhatsApp JID helpers", () => {
  it("strips the device suffix from a JID", () => {
    expect(jidUser("201012345678:12@s.whatsapp.net")).toBe("201012345678");
    expect(jidUser("201012345678@s.whatsapp.net")).toBe("201012345678");
    expect(jidUser("not-a-jid")).toBeNull();
  });

  it("accepts 1:1 chats only", () => {
    expect(isDirectChatJid("201012345678@s.whatsapp.net")).toBe(true);
    expect(isDirectChatJid("123456789@lid")).toBe(true);
    expect(isDirectChatJid("120363000000000000@g.us")).toBe(false);
    expect(isDirectChatJid("status@broadcast")).toBe(false);
    expect(isDirectChatJid("123@newsletter")).toBe(false);
  });

  it("derives a phone number only from phone-based JIDs", () => {
    expect(phoneFromJid("201012345678:4@s.whatsapp.net")).toBe("+201012345678");
    expect(phoneFromJid("123456789@lid")).toBeNull();
    expect(phoneFromJid("120363000000000000@g.us")).toBeNull();
    expect(phoneFromJid("short@s.whatsapp.net")).toBeNull();
  });
});

describe("composeCaptureText", () => {
  it("prefixes sender identity when available", () => {
    expect(composeCaptureText("2 shirts", "Ahmed", "+201012345678")).toBe(
      "From WhatsApp: Ahmed (+201012345678)\n\n2 shirts",
    );
  });

  it("leaves the text verbatim without sender identity", () => {
    expect(composeCaptureText("2 shirts")).toBe("2 shirts");
    expect(composeCaptureText("2 shirts", "  ", "")).toBe("2 shirts");
  });
});

describe("WhatsAppTextPayloadSchema", () => {
  it("accepts a minimal text payload", () => {
    const parsed = WhatsAppTextPayloadSchema.safeParse({ kind: "text", text: "hello" });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty text and malformed phones", () => {
    expect(WhatsAppTextPayloadSchema.safeParse({ kind: "text", text: "  " }).success).toBe(false);
    expect(
      WhatsAppTextPayloadSchema.safeParse({ kind: "text", text: "hi", senderPhone: "010" }).success,
    ).toBe(false);
  });
});

describe("whatsappConnectionState", () => {
  const now = Date.parse("2026-12-20T18:00:00Z");
  const seen = (agoMs: number) => new Date(now - agoMs).toISOString();

  it("treats a missing row as never linked", () => {
    expect(whatsappConnectionState(null, now)).toBe("not_linked");
  });

  it("is connected only while the heartbeat is fresh", () => {
    expect(whatsappConnectionState({ status: "connected", last_seen_at: seen(30_000) }, now)).toBe(
      "connected",
    );
    expect(
      whatsappConnectionState(
        { status: "connected", last_seen_at: seen(WHATSAPP_HEARTBEAT_STALE_MS + 1) },
        now,
      ),
    ).toBe("stale");
    expect(whatsappConnectionState({ status: "connected", last_seen_at: null }, now)).toBe("stale");
  });

  it("expires a QR prompt but keeps terminal states", () => {
    expect(whatsappConnectionState({ status: "qr_pending", last_seen_at: seen(10_000) }, now)).toBe(
      "qr_pending",
    );
    expect(
      whatsappConnectionState({ status: "qr_pending", last_seen_at: seen(10 * 60_000) }, now),
    ).toBe("disconnected");
    expect(
      whatsappConnectionState({ status: "logged_out", last_seen_at: seen(10 * 60_000) }, now),
    ).toBe("logged_out");
    expect(whatsappConnectionState({ status: "disconnected", last_seen_at: seen(1_000) }, now)).toBe(
      "disconnected",
    );
  });
});

describe("WhatsAppStatusPayloadSchema", () => {
  it("accepts a status with an optional phone", () => {
    expect(WhatsAppStatusPayloadSchema.safeParse({ status: "connected" }).success).toBe(true);
    expect(
      WhatsAppStatusPayloadSchema.safeParse({ status: "connected", phone: "+201012345678" }).success,
    ).toBe(true);
  });

  it("accepts a linking QR while pending and rejects malformed ones", () => {
    const qr = "2@AbCdEfGhIjKlMnOpQrStUvWxYz,0123456789";
    expect(WhatsAppStatusPayloadSchema.safeParse({ status: "qr_pending", qr }).success).toBe(true);
    expect(WhatsAppStatusPayloadSchema.safeParse({ status: "qr_pending", qr: "short" }).success).toBe(
      false,
    );
    expect(
      WhatsAppStatusPayloadSchema.safeParse({ status: "qr_pending", qr: "x".repeat(2049) }).success,
    ).toBe(false);
  });

  it("rejects unknown statuses and malformed phones", () => {
    expect(WhatsAppStatusPayloadSchema.safeParse({ status: "online" }).success).toBe(false);
    expect(
      WhatsAppStatusPayloadSchema.safeParse({ status: "connected", phone: "01012345678" }).success,
    ).toBe(false);
  });
});

describe("withSenderNameFallback", () => {
  const base = { customer_name: null, missing_fields: ["customer_name", "address"] };

  it("keeps the name the message provided", () => {
    expect(
      withSenderNameFallback({ ...base, customer_name: "مهند" }, "Mohand Amged").customer_name,
    ).toBe("مهند");
  });

  it("falls back to the WhatsApp profile name and un-marks the field", () => {
    const r = withSenderNameFallback(base, "  Mohand Amged ");
    expect(r.customer_name).toBe("Mohand Amged");
    expect(r.missing_fields).toEqual(["address"]);
  });

  it("stays null when neither source has a name", () => {
    expect(withSenderNameFallback(base, "   ").customer_name).toBeNull();
    expect(withSenderNameFallback(base, undefined)).toEqual(base);
  });
});

describe("whatsappQrCode", () => {
  const now = Date.parse("2026-12-20T18:00:00Z");
  const seen = (agoMs: number) => new Date(now - agoMs).toISOString();
  const qr = "2@AbCdEfGhIjKlMnOpQrStUvWxYz,0123456789";

  it("shows the stored QR only while the worker waits for a scan", () => {
    expect(whatsappQrCode({ status: "qr_pending", last_seen_at: seen(5_000), qr_code: qr }, now)).toBe(
      qr,
    );
    expect(
      whatsappQrCode({ status: "qr_pending", last_seen_at: seen(10 * 60_000), qr_code: qr }, now),
    ).toBeNull();
    expect(whatsappQrCode({ status: "connected", last_seen_at: seen(5_000), qr_code: qr }, now)).toBeNull();
  });

  it("returns null when no QR was stored", () => {
    expect(whatsappQrCode(null, now)).toBeNull();
    expect(
      whatsappQrCode({ status: "qr_pending", last_seen_at: seen(5_000), qr_code: null }, now),
    ).toBeNull();
  });
});
