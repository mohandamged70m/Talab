import { test } from "node:test";
import assert from "node:assert/strict";
import type { WAMessage } from "@whiskeysockets/baileys";
import { isDirectChatJid, parseMessage, senderIdentity, unwrapMessage } from "../src/parse.js";

function msg(
  key: Partial<WAMessage["key"]>,
  message: Record<string, unknown> | null,
  pushName?: string,
): WAMessage {
  return {
    key: { remoteJid: "201012345678@s.whatsapp.net", fromMe: false, id: "ABC123", ...key },
    message,
    pushName,
  } as unknown as WAMessage;
}

test("plain and extended text are captured", () => {
  assert.deepEqual(parseMessage(msg({}, { conversation: "  2 shirts  " })), {
    kind: "text",
    text: "2 shirts",
  });
  assert.deepEqual(parseMessage(msg({}, { extendedTextMessage: { text: "1 abaya, size M" } })), {
    kind: "text",
    text: "1 abaya, size M",
  });
});

test("ephemeral / view-once wrappers are unwrapped", () => {
  const wrapped = {
    ephemeralMessage: { message: { viewOnceMessageV2: { message: { conversation: "hi" } } } },
  };
  assert.deepEqual(parseMessage(msg({}, wrapped)), { kind: "text", text: "hi" });
  assert.deepEqual(unwrapMessage(wrapped as never), { conversation: "hi" });
});

test("image keeps its caption; audio carries its mime", () => {
  assert.deepEqual(
    parseMessage(msg({}, { imageMessage: { caption: " receipt ", mimetype: "image/jpeg" } })),
    { kind: "image", caption: "receipt", mimetype: "image/jpeg" },
  );
  assert.deepEqual(
    parseMessage(msg({}, { audioMessage: { mimetype: "audio/ogg; codecs=opus", ptt: true } })),
    { kind: "audio", mimetype: "audio/ogg; codecs=opus" },
  );
});

test("unsupported content is skipped with a reason", () => {
  assert.deepEqual(parseMessage(msg({}, { videoMessage: { caption: "v" } })), {
    kind: "skip",
    reason: "video",
  });
  assert.deepEqual(parseMessage(msg({}, { documentMessage: { fileName: "a.pdf" } })), {
    kind: "skip",
    reason: "document",
  });
  assert.deepEqual(parseMessage(msg({}, null)), { kind: "skip", reason: "empty" });
  assert.deepEqual(parseMessage(msg({}, {})), { kind: "skip", reason: "unsupported" });
});

test("only 1:1 chats pass the direct-chat filter", () => {
  assert.equal(isDirectChatJid("201012345678@s.whatsapp.net"), true);
  assert.equal(isDirectChatJid("123456789012345@lid"), true);
  assert.equal(isDirectChatJid("120363000000000000@g.us"), false);
  assert.equal(isDirectChatJid("status@broadcast"), false);
  assert.equal(isDirectChatJid("12345@newsletter"), false);
  assert.equal(isDirectChatJid(""), false);
});

test("sender identity prefers a phone-number JID, including the alternate", () => {
  assert.deepEqual(senderIdentity(msg({}, {}, "Ahmed")), {
    chatJid: "201012345678@s.whatsapp.net",
    name: "Ahmed",
    phone: "+201012345678",
  });

  const lidFirst = senderIdentity(
    msg(
      {
        remoteJid: "123456789012345:2@lid",
        remoteJidAlt: "201012345678:7@s.whatsapp.net",
      },
      {},
      "Mona",
    ),
  );
  assert.equal(lidFirst.phone, "+201012345678");

  const lidOnly = senderIdentity(msg({ remoteJid: "123456789012345@lid" }, {}));
  assert.equal(lidOnly.phone, undefined);
});
