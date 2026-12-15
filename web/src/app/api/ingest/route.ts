import { NextResponse } from "next/server";
import { getSessionBusiness } from "@/lib/session";
import { ingest, type InboxSource } from "@/lib/ingest";
import { MAX_TEXT_CHARS, mediaExt, mediaKindOf, validateMedia } from "@/lib/media";

export const maxDuration = 60;

/**
 * POST /api/ingest
 *  - JSON { text, source? }            -> text capture (ticket 03)
 *  - multipart form-data file=...      -> screenshot (06) / voice note (07)
 * Returns the stored Inbox Item id + Draft (or manual-entry draft).
 * Uploads are size/type-capped server-side (lib/media.ts); error responses
 * carry codes only — internal messages are logged, never returned.
 */
export async function POST(req: Request) {
  const session = await getSessionBusiness();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  try {
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "file_missing" }, { status: 400 });
      }
      const mime = file.type || "application/octet-stream";
      const kind = mediaKindOf(mime);
      if (!kind) return NextResponse.json({ error: "unsupported_media_type" }, { status: 415 });
      const invalid = validateMedia(mime, file.size);
      if (invalid) return NextResponse.json({ error: invalid }, { status: 413 });

      const bytes = new Uint8Array(await file.arrayBuffer());
      const base64 = Buffer.from(bytes).toString("base64");
      const result = await ingest(
        session.businessId,
        kind,
        { kind, mediaBase64: base64, mimeType: mime },
        { bytes, mimeType: mime, ext: mediaExt(mime, kind) },
      );
      return NextResponse.json(result, { status: 201 });
    }

    const body = (await req.json().catch(() => null)) as { text?: unknown; source?: unknown } | null;
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text) return NextResponse.json({ error: "text_required" }, { status: 400 });
    if (text.length > MAX_TEXT_CHARS) return NextResponse.json({ error: "text_too_long" }, { status: 413 });
    const source: InboxSource = body?.source === "share_target" ? "share_target" : "text";

    const result = await ingest(session.businessId, source, { kind: "text", text });
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    console.error("ingest failed", e);
    return NextResponse.json({ error: "ingest_failed" }, { status: 500 });
  }
}
