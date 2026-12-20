import { timingSafeEqual } from "node:crypto";

export type WhatsAppWorkerAuth =
  | { ok: true; sellerId: string }
  | { ok: false; status: 401 | 503; error: string };

/**
 * Authenticate the Baileys worker by its shared bearer token. The token maps
 * to exactly one Seller for the pilot number (WHATSAPP_SELLER_ID), never to
 * client input (ADR-0004). Used by the ingest and status routes.
 */
export function authenticateWhatsAppWorker(req: Request): WhatsAppWorkerAuth {
  const token = process.env.WHATSAPP_INGEST_TOKEN;
  const sellerId = process.env.WHATSAPP_SELLER_ID;
  if (!token || !sellerId) return { ok: false, status: 503, error: "whatsapp_not_configured" };

  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const a = Buffer.from(got);
  const b = Buffer.from(token);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, status: 401, error: "unauthorized" };
  }
  return { ok: true, sellerId };
}
