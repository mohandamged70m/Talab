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

/** Connection reports the worker sends to /api/ingest/whatsapp/status. */
export const WHATSAPP_WORKER_STATUSES = ["connected", "qr_pending", "disconnected", "logged_out"] as const;
export type WhatsAppWorkerStatus = (typeof WHATSAPP_WORKER_STATUSES)[number];

export const WhatsAppStatusPayloadSchema = z.object({
  status: z.enum(WHATSAPP_WORKER_STATUSES),
  phone: z
    .string()
    .regex(/^\+[1-9]\d{7,14}$/)
    .optional(),
  /** Baileys linking QR while the device is not registered (rotates often). */
  qr: z.string().trim().min(8).max(2048).optional(),
});
export type WhatsAppStatusPayload = z.infer<typeof WhatsAppStatusPayloadSchema>;

/** How long a report is trusted without a new heartbeat. The worker reports on
 *  every socket event and once a minute while open, so an older row means the
 *  process died without a clean disconnect. */
export const WHATSAPP_HEARTBEAT_STALE_MS = 2 * 60_000;

/** Effective state shown in the UI, derived from the stored row. */
export type WhatsAppConnectionState =
  | "not_linked"
  | "connected"
  | "stale"
  | "qr_pending"
  | "logged_out"
  | "disconnected";

export function whatsappConnectionState(
  row: { status: string; last_seen_at: string | null } | null,
  nowMs: number = Date.now(),
): WhatsAppConnectionState {
  if (!row) return "not_linked";
  const seenMs = row.last_seen_at ? Date.parse(row.last_seen_at) : NaN;
  const fresh = Number.isFinite(seenMs) && nowMs - seenMs <= WHATSAPP_HEARTBEAT_STALE_MS;
  switch (row.status) {
    case "connected":
      return fresh ? "connected" : "stale";
    case "qr_pending":
      return fresh ? "qr_pending" : "disconnected";
    case "logged_out":
      return "logged_out";
    default:
      return "disconnected";
  }
}

/** The QR to show in the UI: the stored one, only while the worker is actually
 *  waiting for a scan on a fresh heartbeat (a rotated-out QR must not linger). */
export function whatsappQrCode(
  row: { status: string; last_seen_at: string | null; qr_code?: string | null } | null,
  nowMs: number = Date.now(),
): string | null {
  if (!row?.qr_code) return null;
  return whatsappConnectionState(row, nowMs) === "qr_pending" ? row.qr_code : null;
}

/**
 * The customer name comes from the message when the extractor found one;
 * otherwise fall back to the WhatsApp sender profile name the worker sent
 * along. Never invents a name: both sources empty leaves it null.
 */
export function withSenderNameFallback<T extends { customer_name: string | null; missing_fields: string[] }>(
  draft: T,
  senderName: string | null | undefined,
): T {
  const name = senderName?.trim();
  if (draft.customer_name || !name) return draft;
  return {
    ...draft,
    customer_name: name,
    missing_fields: draft.missing_fields.filter((f) => f !== "customer_name"),
  };
}
