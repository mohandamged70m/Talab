/** Upload limits for capture media. Checked on the client (fast fail) and
 *  again on the server (authoritative). Sized for low-end phones on weak
 *  data and the Gemini inline-media payload budget. */

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
export const MAX_TEXT_CHARS = 10_000;

const IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const AUDIO_MIMES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/mp4",
  "audio/m4a",
  "audio/aac",
  "audio/webm",
]);

export type MediaKind = "image" | "audio";

/** Returns an error code, or null when the upload is acceptable. */
export function validateMedia(mimeType: string, sizeBytes: number): string | null {
  const mime = (mimeType || "").toLowerCase().split(";")[0].trim();
  if (IMAGE_MIMES.has(mime)) {
    return sizeBytes > MAX_IMAGE_BYTES ? "image_too_large" : null;
  }
  if (AUDIO_MIMES.has(mime)) {
    return sizeBytes > MAX_AUDIO_BYTES ? "audio_too_large" : null;
  }
  return "unsupported_media_type";
}

export function mediaKindOf(mimeType: string): MediaKind | null {
  const mime = (mimeType || "").toLowerCase().split(";")[0].trim();
  if (IMAGE_MIMES.has(mime)) return "image";
  if (AUDIO_MIMES.has(mime)) return "audio";
  return null;
}

export function mediaExt(mimeType: string, kind: MediaKind): string {
  const sub = (mimeType || "").toLowerCase().split("/")[1]?.split(";")[0] ?? "";
  if (kind === "image") return sub === "jpeg" || sub === "jpg" ? "jpg" : sub || "jpg";
  return sub === "x-wav" ? "wav" : sub === "mpeg" ? "mp3" : sub || "mp3";
}
