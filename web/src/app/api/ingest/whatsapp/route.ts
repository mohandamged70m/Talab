import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "node:crypto";
import { ingest } from "@/lib/ingest";
import {
  MAX_AUDIO_BYTES,
  MAX_TEXT_CHARS,
  mediaExt,
  mediaKindOf,
  sniffMediaMime,
  validateMedia,
} from "@/lib/media";
import { rateLimit } from "@/lib/rate-limit";
import { readJsonCapped } from "@/lib/request-body";
import { composeCaptureText, WhatsAppTextPayloadSchema } from "@/lib/whatsapp";

export const maxDuration = 60;

/** Multipart overhead allowance above the largest accepted file. */
const MAX_MULTIPART_BYTES = MAX_AUDIO_BYTES + 1024 * 1024;
/** 10k chars of UTF-8 can be at most ~40 KB; leave room for JSON framing. */
const MAX_JSON_BYTES = 64 * 1024;
const INGEST_LIMIT_PER_WINDOW = 60;
const INGEST_WINDOW_MS = 60_000;

function tokenMatches(header: string | null, expected: string): boolean {
  const got = (header ?? "").replace(/^Bearer\s+/i, "").trim();
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function optionalField(form: FormData, key: string, maxLength: number): string | undefined {
  const value = form.get(key);
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

/**
 * POST /api/ingest/whatsapp
 * Machine-to-machine intake for the Baileys worker (see docs/adr/0004):
 *  - JSON { kind: "text", text, senderName?, senderPhone? }
 *  - multipart form-data file=..., kind=image|audio, caption?
 * Authenticated by a shared bearer token, not a Clerk session. The token maps
 * to exactly one Seller for the pilot number (WHATSAPP_SELLER_ID). Feeds the
 * same Ingest module as in-app capture, so extraction, quotas and storage are
 * identical.
 */
export async function POST(req: Request) {
  const token = process.env.WHATSAPP_INGEST_TOKEN;
  const sellerId = process.env.WHATSAPP_SELLER_ID;
  if (!token || !sellerId) {
    return NextResponse.json({ error: "whatsapp_not_configured" }, { status: 503 });
  }
  if (!tokenMatches(req.headers.get("authorization"), token)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const limited = rateLimit(`whatsapp-ingest:${sellerId}`, INGEST_LIMIT_PER_WINDOW, INGEST_WINDOW_MS);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "ingest_failed" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  try {
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const declared = Number(req.headers.get("content-length") ?? "");
      if (Number.isFinite(declared) && declared > MAX_MULTIPART_BYTES) {
        return NextResponse.json({ error: "audio_too_large" }, { status: 413 });
      }
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "file_missing" }, { status: 400 });
      }
      const declaredMime = (file.type || "application/octet-stream").toLowerCase();
      const declaredKind = mediaKindOf(declaredMime);
      if (!declaredKind) return NextResponse.json({ error: "unsupported_media_type" }, { status: 415 });
      const invalid = validateMedia(declaredMime, file.size);
      if (invalid) {
        return NextResponse.json({ error: invalid }, { status: invalid === "file_missing" ? 400 : 413 });
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const mime = sniffMediaMime(bytes);
      const kind = mime ? mediaKindOf(mime) : null;
      // Reject a file whose real bytes are not the declared image/audio family.
      if (!mime || !kind || kind !== declaredKind) {
        return NextResponse.json({ error: "unsupported_media_type" }, { status: 415 });
      }
      const base64 = Buffer.from(bytes).toString("base64");
      const caption = optionalField(form, "caption", MAX_TEXT_CHARS);
      const senderName = optionalField(form, "senderName", 120);
      const senderPhone = optionalField(form, "senderPhone", 20);
      const composedCaption = caption
        ? composeCaptureText(caption, senderName, senderPhone)
        : undefined;
      const result = await ingest(
        sellerId,
        "whatsapp",
        { kind, mediaBase64: base64, mimeType: mime, caption: composedCaption },
        { bytes, mimeType: mime, ext: mediaExt(mime, kind) },
      );
      revalidatePath("/inbox");
      return NextResponse.json(result, { status: 201 });
    }

    const parsed = await readJsonCapped(req, MAX_JSON_BYTES);
    if (!parsed.ok) {
      if (parsed.tooLarge) return NextResponse.json({ error: "text_too_long" }, { status: 413 });
      return NextResponse.json({ error: "text_required" }, { status: 400 });
    }
    const body = WhatsAppTextPayloadSchema.safeParse(parsed.value);
    if (!body.success) {
      const tooLong = body.error.issues.some((issue) => issue.code === "too_big");
      return NextResponse.json({ error: tooLong ? "text_too_long" : "text_required" }, { status: tooLong ? 413 : 400 });
    }
    const text = composeCaptureText(body.data.text, body.data.senderName, body.data.senderPhone);
    if (text.length > MAX_TEXT_CHARS + 200) {
      return NextResponse.json({ error: "text_too_long" }, { status: 413 });
    }

    const result = await ingest(sellerId, "whatsapp", { kind: "text", text });
    revalidatePath("/inbox");
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    console.error("whatsapp ingest failed", e);
    return NextResponse.json({ error: "ingest_failed" }, { status: 500 });
  }
}
