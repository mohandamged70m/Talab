import { z } from "zod";
import { MAX_TEXT_CHARS } from "./media";

/** Pure helpers for the Baileys -> Ingest bridge (`/api/ingest/whatsapp`).
 *  Keep this file free of Supabase/Next imports so it stays unit-testable. */

/** WhatsApp JIDs are `<user>:<device>@<server>`; return just the user part. */
export function jidUser(jid: string): string | null {
  const at = jid.lastIndexOf("@");
  if (at <= 0) return null;
  const user = jid.slice(0, at).split(":")[0];
  return user || null;
}

/** True for 1:1 chats only (groups, status, broadcasts and newsletters excluded). */
export function isDirectChatJid(jid: string): boolean {
  return /@(s\.whatsapp\.net|lid)$/.test(jid);
}

/** `201234567890@s.whatsapp.net` -> `+201234567890`. Null for non-phone
 *  JIDs (e.g. `@lid`, where the user part is a linked-device id, not a number). */
export function phoneFromJid(jid: string): string | null {
  if (!jid.endsWith("@s.whatsapp.net")) return null;
  const user = jidUser(jid);
  if (!user || !/^\d{8,15}$/.test(user)) return null;
  return `+${user}`;
}

export const WhatsAppTextPayloadSchema = z.object({
  kind: z.literal("text"),
  text: z.string().trim().min(1).max(MAX_TEXT_CHARS),
  senderName: z.string().trim().max(120).optional(),
  senderPhone: z
    .string()
    .regex(/^\+[1-9]\d{7,14}$/)
    .optional(),
  messageId: z.string().max(200).optional(),
});
export type WhatsAppTextPayload = z.infer<typeof WhatsAppTextPayloadSchema>;

/**
 * Prefix the captured text with the sender identity WhatsApp already knows, so
 * the Extractor can fill the Customer phone/name without the Owner retyping it.
 * The message body stays verbatim below the header.
 */
export function composeCaptureText(
  text: string,
  senderName?: string | null,
  senderPhone?: string | null,
): string {
  const name = senderName?.trim() ?? "";
  const phone = senderPhone?.trim() ?? "";
  const who = [name, phone ? `(${phone})` : ""].filter(Boolean).join(" ");
  return who ? `From WhatsApp: ${who}\n\n${text}` : text;
}
