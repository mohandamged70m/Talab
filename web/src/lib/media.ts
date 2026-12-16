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
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return "file_missing";
  if (IMAGE_MIMES.has(mime)) {
    return sizeBytes > MAX_IMAGE_BYTES ? "image_too_large" : null;
  }
  if (AUDIO_MIMES.has(mime)) {
    return sizeBytes > MAX_AUDIO_BYTES ? "audio_too_large" : null;
  }
  return "unsupported_media_type";
}

function startsWith(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  if (bytes.length < offset + sig.length) return false;
  return sig.every((b, i) => bytes[offset + i] === b);
}

function ascii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (bytes.length < offset + text.length) return false;
  for (let i = 0; i < text.length; i++) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

/** Detect the real media family from magic bytes instead of trusting the
 *  client-declared Content-Type. Returns the canonical MIME or null. */
export function sniffMediaMime(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null;
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (ascii(bytes, 0, "GIF87a") || ascii(bytes, 0, "GIF89a")) return "image/gif";
  if (ascii(bytes, 0, "RIFF") && ascii(bytes, 8, "WEBP")) return "image/webp";
  if (ascii(bytes, 0, "RIFF") && ascii(bytes, 8, "WAVE")) return "audio/wav";
  if (ascii(bytes, 0, "OggS")) return "audio/ogg";
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return "audio/webm";
  if (bytes.length >= 8 && ascii(bytes, 4, "ftyp")) return "audio/mp4";
  if (ascii(bytes, 0, "ID3")) return "audio/mpeg";
  if (
    bytes.length >= 2 &&
    bytes[0] === 0xff &&
    (bytes[1] & 0xf6) === 0xf0
  ) {
    return "audio/aac";
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
    return "audio/mpeg";
  }
  return null;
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
