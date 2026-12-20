import type { WAMessage } from "@whiskeysockets/baileys";
import { isJidBroadcast, isJidGroup, isJidNewsletter, isPnUser, jidNormalizedUser } from "@whiskeysockets/baileys";

/** Minimal structural view of the protobuf content we care about. Kept local
 *  so slimmer Baileys protobuf builds do not break the worker's types. */
export interface MessageContent {
  conversation?: string | null;
  extendedTextMessage?: { text?: string | null } | null;
  imageMessage?: { caption?: string | null; mimetype?: string | null } | null;
  audioMessage?: { mimetype?: string | null; ptt?: boolean | null } | null;
  videoMessage?: { caption?: string | null } | null;
  documentMessage?: { fileName?: string | null } | null;
  stickerMessage?: unknown;
  ephemeralMessage?: { message?: MessageContent | null } | null;
  viewOnceMessage?: { message?: MessageContent | null } | null;
  viewOnceMessageV2?: { message?: MessageContent | null } | null;
  viewOnceMessageV2Extension?: { message?: MessageContent | null } | null;
  documentWithCaptionMessage?: { message?: MessageContent | null } | null;
}

export type ParsedMessage =
  | { kind: "text"; text: string }
  | { kind: "image"; caption: string | null; mimetype: string }
  | { kind: "audio"; mimetype: string }
  | { kind: "skip"; reason: string };

/** Peel the wrapper messages WhatsApp puts around real content. */
export function unwrapMessage(content: MessageContent | null | undefined): MessageContent | null {
  let current = content ?? null;
  for (let depth = 0; current && depth < 5; depth++) {
    const wrapped =
      current.ephemeralMessage?.message ??
      current.viewOnceMessage?.message ??
      current.viewOnceMessageV2?.message ??
      current.viewOnceMessageV2Extension?.message ??
      current.documentWithCaptionMessage?.message;
    if (!wrapped) return current;
    current = wrapped;
  }
  return current;
}

/** Classify a message for forwarding. Text and media are captured; anything
 *  else is skipped with a reason so the logs stay explainable. */
export function parseMessage(m: WAMessage): ParsedMessage {
  const content = unwrapMessage(m.message as MessageContent | null | undefined);
  if (!content) return { kind: "skip", reason: "empty" };

  const conversation = typeof content.conversation === "string" ? content.conversation.trim() : "";
  if (conversation) return { kind: "text", text: conversation };

  const extended = content.extendedTextMessage?.text?.trim();
  if (extended) return { kind: "text", text: extended };

  if (content.imageMessage) {
    return {
      kind: "image",
      caption: content.imageMessage.caption?.trim() || null,
      mimetype: content.imageMessage.mimetype || "image/jpeg",
    };
  }
  if (content.audioMessage) {
    return { kind: "audio", mimetype: content.audioMessage.mimetype || "audio/ogg" };
  }
  if (content.videoMessage) return { kind: "skip", reason: "video" };
  if (content.documentMessage) return { kind: "skip", reason: "document" };
  if (content.stickerMessage) return { kind: "skip", reason: "sticker" };
  return { kind: "skip", reason: "unsupported" };
}

/** 1:1 chats only: no groups, status, broadcast lists or channels. */
export function isDirectChatJid(jid: string): boolean {
  return Boolean(jid) && !isJidGroup(jid) && !isJidBroadcast(jid) && !isJidNewsletter(jid);
}

export interface SenderIdentity {
  chatJid: string;
  name?: string;
  phone?: string;
}

/** Pull the sender display name and, when WhatsApp exposes a phone-number JID,
 *  the E.164 number. In v7 the chat JID is often a LID; `remoteJidAlt` carries
 *  the PN form when both are known. */
export function senderIdentity(m: WAMessage): SenderIdentity {
  const chatJid = m.key.remoteJid ?? "";
  const name = m.pushName?.trim() || undefined;
  let phone: string | undefined;
  for (const jid of [m.key.remoteJid, m.key.remoteJidAlt]) {
    if (!jid || !isPnUser(jid)) continue;
    const user = jidNormalizedUser(jid).split("@")[0] ?? "";
    if (/^\d{8,15}$/.test(user)) phone = `+${user}`;
    break;
  }
  return { chatJid, name, phone };
}
