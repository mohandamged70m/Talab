import { createHash } from "node:crypto";
import { extractDraft, type ExtractInput } from "./extractor/gemini";
import {
  findRecentPendingMediaCapture,
  findRecentPendingTextCapture,
  getMonthlyAiCalls,
  incrementUsage,
  insertPendingCapture,
  removeCaptureMediaObjects,
  setCaptureExtraction,
  uploadCaptureMedia,
} from "./data/mutations";
import type { CaptureSource } from "./data/schemas";
import type { CaptureRecord, StoredExtraction } from "./data/types";
import { monthlyAiLimit } from "./usage";
import { withSenderNameFallback } from "./whatsapp";

/** How long an identical text submission counts as a retry/double-tap. */
const TEXT_DEDUPE_WINDOW_MS = 2 * 60 * 1000;

function resultFromCapture(
  row: CaptureRecord,
  rateLimited = false,
): IngestResult | null {
  const ai = row.extraction;
  if (!ai || typeof ai !== "object" || !ai.draft) return null;
  return {
    captureId: row.id,
    draft: ai.draft as IngestResult["draft"],
    phoneE164: ai.phoneE164 ?? null,
    highlightedFields: Array.isArray(ai.highlightedFields) ? ai.highlightedFields : [],
    extractionSource: ai.extractionSource === "gemini" ? "gemini" : "manual",
    rateLimited,
  };
}

export interface IngestResult {
  captureId: string;
  draft: Awaited<ReturnType<typeof extractDraft>>["result"]["draft"];
  phoneE164: string | null;
  highlightedFields: string[];
  extractionSource: "gemini" | "manual";
  rateLimited: boolean;
}

/**
 * Capture -> pending capture -> Draft. Media (when present) goes to the
 * private bucket first. When the monthly AI budget is exhausted, extraction
 * is skipped and the Owner gets manual entry (never a hard block).
 */
export async function ingest(
  sellerId: string,
  source: CaptureSource,
  input: ExtractInput,
  media?: { bytes: Uint8Array; mimeType: string; ext: string },
  opts?: { fallbackCustomerName?: string },
): Promise<IngestResult> {
  // Retry after a lost response (or a double-tap across devices): same text
  // within the window goes back to the original capture instead of creating
  // a duplicate draft and spending another AI call.
  if (input.kind === "text") {
    const since = new Date(Date.now() - TEXT_DEDUPE_WINDOW_MS).toISOString();
    const dup = await findRecentPendingTextCapture(sellerId, input.text, since);
    if (dup) {
      const existing = resultFromCapture(dup);
      if (existing) return existing;
    }
  }

  let mediaPath: string | null = null;
  if (media) {
    const hash = createHash("sha256").update(media.bytes).digest("hex").slice(0, 32);
    // Identical media for an existing pending capture (retry after a lost
    // response) goes back to that draft instead of creating a second copy.
    const dup = await findRecentPendingMediaCapture(sellerId, `${sellerId}/${hash}-`);
    if (dup) {
      const existing = resultFromCapture(dup);
      if (existing) return existing;
    }
    mediaPath = `${sellerId}/${hash}-${crypto.randomUUID()}.${media.ext}`;
    await uploadCaptureMedia(mediaPath, media.bytes, media.mimeType);
  }

  const used = await getMonthlyAiCalls(sellerId);
  const rateLimited = used >= monthlyAiLimit();

  let captureId: string;
  try {
    const created = await insertPendingCapture(sellerId, {
      source,
      raw_text: input.kind === "text" ? input.text : input.caption ?? null,
      media_path: mediaPath,
    });
    captureId = created.id;
  } catch (e) {
    // Do not leave an orphaned object in Storage when the row failed.
    if (mediaPath) {
      try {
        await removeCaptureMediaObjects([mediaPath]);
      } catch {
        // Best-effort cleanup; the capture failure still surfaces.
      }
    }
    throw e;
  }

  const extraction = rateLimited
    ? { result: (await import("./extractor/core")).manualDraft(), source: "manual" as const }
    : await extractDraft(input);

  if (extraction.source === "gemini") {
    await incrementUsage(sellerId, { aiCalls: 1 });
  }

  const { draft: extracted, phoneE164, highlightedFields } = extraction.result;
  // Message name first; the WhatsApp sender name only fills a blank.
  const draft = withSenderNameFallback(extracted, opts?.fallbackCustomerName);
  const aiResult: StoredExtraction = {
    draft,
    phoneE164,
    highlightedFields,
    extractionSource: extraction.source,
  };
  // Keep the extracted draft even if the first write blips; the raw input is
  // already stored, so a persistent failure degrades to manual review rather
  // than losing the capture.
  try {
    await setCaptureExtraction(sellerId, captureId, aiResult);
  } catch {
    try {
      await setCaptureExtraction(sellerId, captureId, aiResult);
    } catch (retryErr) {
      console.error("capture extraction update failed", retryErr);
    }
  }

  return {
    captureId,
    draft,
    phoneE164,
    highlightedFields,
    extractionSource: extraction.source,
    rateLimited,
  };
}
