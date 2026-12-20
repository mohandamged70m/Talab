import { describe, expect, it } from "vitest";
import {
  composeCaptureText,
  isDirectChatJid,
  jidUser,
  phoneFromJid,
  WhatsAppTextPayloadSchema,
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
