import { NextResponse } from "next/server";
import { recordWhatsAppStatus } from "@/lib/data/mutations";
import { rateLimit } from "@/lib/rate-limit";
import { readJsonCapped } from "@/lib/request-body";
import { WhatsAppStatusPayloadSchema } from "@/lib/whatsapp";
import { authenticateWhatsAppWorker } from "@/lib/whatsapp-worker-auth";

export const maxDuration = 15;

/** Small JSON body; the schema caps every field anyway. */
const MAX_JSON_BYTES = 4 * 1024;
const STATUS_LIMIT_PER_WINDOW = 30;
const STATUS_WINDOW_MS = 60_000;

/**
 * POST /api/ingest/whatsapp/status
 * The Baileys worker reports its socket state here (connected / qr_pending /
 * disconnected / logged_out) plus a heartbeat while connected, so the seller's
 * UI can show whether WhatsApp is linked. Bearer-token authenticated like the
 * ingest route; the token maps to one Seller.
 */
export async function POST(req: Request) {
  const auth = authenticateWhatsAppWorker(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const limited = rateLimit(`whatsapp-status:${auth.sellerId}`, STATUS_LIMIT_PER_WINDOW, STATUS_WINDOW_MS);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  const parsed = await readJsonCapped(req, MAX_JSON_BYTES);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.tooLarge ? "payload_too_large" : "invalid_body" }, { status: 400 });
  }
  const body = WhatsAppStatusPayloadSchema.safeParse(parsed.value);
  if (!body.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  try {
    await recordWhatsAppStatus(auth.sellerId, body.data.status, body.data.phone ?? null, body.data.qr ?? null);
  } catch (e) {
    console.error("whatsapp status write failed", e);
    return NextResponse.json({ error: "status_write_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
