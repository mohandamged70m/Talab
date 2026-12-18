import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { ingest } from "@/lib/ingest";
import type { CaptureSource } from "@/lib/data/schemas";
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

export const maxDuration = 60;

/** Multipart overhead allowance above the largest accepted file. */
const MAX_MULTIPART_BYTES = MAX_AUDIO_BYTES + 1024 * 1024;
/** 10k chars of UTF-8 can be at most ~40 KB; leave room for JSON framing. */
const MAX_JSON_BYTES = 64 * 1024;
const INGEST_LIMIT_PER_WINDOW = 20;
const INGEST_WINDOW_MS = 60_000;

/**
 * POST /api/ingest
 *  - JSON { text, source? }            -> text capture
 *  - multipart form-data file=...      -> screenshot / voice note
 * Returns the stored capture id + Draft/extraction metadata. Uploads are
 * size/type-capped server-side, sniffed by magic bytes, and rate-limited per
 * Seller; error responses carry codes only — internal messages are logged,
 * never returned.
 */
export async function POST(req: Request) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const limited = rateLimit(
    `ingest:${session.sellerId}`,
    INGEST_LIMIT_PER_WINDOW,
    INGEST_WINDOW_MS,
  );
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
      if (invalid) return NextResponse.json({ error: invalid }, { status: invalid === "file_missing" ? 400 : 413 });

      const bytes = new Uint8Array(await file.arrayBuffer());
      const mime = sniffMediaMime(bytes);
      const kind = mime ? mediaKindOf(mime) : null;
      // Reject a file whose real bytes are not the declared image/audio family.
      if (!mime || !kind || kind !== declaredKind) {
        return NextResponse.json({ error: "unsupported_media_type" }, { status: 415 });
      }
      const base64 = Buffer.from(bytes).toString("base64");
      const result = await ingest(
        session.sellerId,
        kind,
        { kind, mediaBase64: base64, mimeType: mime },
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
    const body = parsed.value as { text?: unknown; source?: unknown } | null;
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text) return NextResponse.json({ error: "text_required" }, { status: 400 });
    if (text.length > MAX_TEXT_CHARS) return NextResponse.json({ error: "text_too_long" }, { status: 413 });
    const source: CaptureSource = body?.source === "share_target" ? "share_target" : "text";

    const result = await ingest(session.sellerId, source, { kind: "text", text });
    revalidatePath("/inbox");
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    console.error("ingest failed", e);
    return NextResponse.json({ error: "ingest_failed" }, { status: 500 });
  }
}
