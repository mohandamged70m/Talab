import { createHash } from "node:crypto";
import { createServiceClient } from "./supabase";
import { extractDraft, type ExtractInput } from "./extractor/gemini";
import { getMonthlyAiCalls, incrementUsage, monthlyAiLimit } from "./usage";

/** How long an identical text submission counts as a retry/double-tap. */
const TEXT_DEDUPE_WINDOW_MS = 2 * 60 * 1000;

interface StoredAiResult {
  draft: IngestResult["draft"];
  phoneE164: string | null;
  highlightedFields: string[];
  extractionSource: "gemini" | "manual";
}

function resultFromRow(
  row: { id: unknown; ai_result: unknown },
  rateLimited = false,
): IngestResult | null {
  const ai = row.ai_result as StoredAiResult | null;
  if (!ai || typeof ai !== "object" || !ai.draft) return null;
  return {
    inboxItemId: row.id as string,
    draft: ai.draft,
    phoneE164: ai.phoneE164 ?? null,
    highlightedFields: Array.isArray(ai.highlightedFields) ? ai.highlightedFields : [],
    extractionSource: ai.extractionSource === "gemini" ? "gemini" : "manual",
    rateLimited,
  };
}

export type InboxSource = "text" | "share_target" | "image" | "audio";

export interface IngestResult {
  inboxItemId: string;
  draft: Awaited<ReturnType<typeof extractDraft>>["result"]["draft"];
  phoneE164: string | null;
  highlightedFields: string[];
  extractionSource: "gemini" | "manual";
  rateLimited: boolean;
}

/**
 * Capture -> Inbox Item -> Draft. Media (when present) goes to the private
 * bucket first. When the monthly AI budget is exhausted, extraction is
 * skipped and the Owner gets manual entry (never a hard block).
 */
export async function ingest(
  businessId: string,
  source: InboxSource,
  input: ExtractInput,
  media?: { bytes: Uint8Array; mimeType: string; ext: string },
): Promise<IngestResult> {
  const supabase = createServiceClient();

  // Retry after a lost response (or a double-tap across devices): same text
  // within the window goes back to the original Inbox Item instead of
  // creating a duplicate draft and spending another AI call.
  if (input.kind === "text") {
    const since = new Date(Date.now() - TEXT_DEDUPE_WINDOW_MS).toISOString();
    const { data: dup } = await supabase
      .from("inbox_items")
      .select("id, ai_result")
      .eq("business_id", businessId)
      .eq("raw_text", input.text)
      .eq("status", "draft")
      .gte("created_at", since)
      .not("ai_result", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (dup) {
      const existing = resultFromRow(dup);
      if (existing) return existing;
    }
  }

  let mediaPath: string | null = null;
  if (media) {
    const hash = createHash("sha256").update(media.bytes).digest("hex").slice(0, 32);
    // Identical media for an existing draft (retry after a lost response) goes
    // back to that draft instead of creating a second copy + AI call.
    const { data: dup } = await supabase
      .from("inbox_items")
      .select("id, ai_result")
      .eq("business_id", businessId)
      .eq("status", "draft")
      .like("media_path", `${businessId}/${hash}-%`)
      .not("ai_result", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (dup) {
      const existing = resultFromRow(dup);
      if (existing) return existing;
    }
    mediaPath = `${businessId}/${hash}-${crypto.randomUUID()}.${media.ext}`;
    const { error } = await supabase.storage
      .from("inbox-media")
      .upload(mediaPath, media.bytes, { contentType: media.mimeType, upsert: false });
    if (error) throw new Error(`media upload failed: ${error.message}`);
  }

  const used = await getMonthlyAiCalls(businessId);
  const rateLimited = used >= monthlyAiLimit();

  const { data: item, error } = await supabase
    .from("inbox_items")
    .insert({
      business_id: businessId,
      source,
      raw_text: input.kind === "text" ? input.text : null,
      media_path: mediaPath,
      status: "draft",
    })
    .select("id")
    .single();
  if (error) {
    // Do not leave an orphaned object in Storage when the row failed.
    if (mediaPath) {
      try {
        await supabase.storage.from("inbox-media").remove([mediaPath]);
      } catch {
        // Best-effort cleanup; the inbox row failure still surfaces.
      }
    }
    throw new Error(`inbox create failed: ${error.message}`);
  }

  const extraction = rateLimited
    ? { result: (await import("./extractor/core")).manualDraft(), source: "manual" as const }
    : await extractDraft(input);

  if (extraction.source === "gemini") {
    await incrementUsage(businessId, { aiCalls: 1 });
  }

  const { draft, phoneE164, highlightedFields } = extraction.result;
  const aiResult: StoredAiResult = {
    draft,
    phoneE164,
    highlightedFields,
    extractionSource: extraction.source,
  };
  // Keep the extracted draft even if the first write blips; the raw input is
  // already stored, so a persistent failure degrades to manual review rather
  // than losing the Inbox Item.
  const { error: aErr } = await supabase
    .from("inbox_items")
    .update({ ai_result: aiResult })
    .eq("id", item.id);
  if (aErr) {
    const { error: retryErr } = await supabase
      .from("inbox_items")
      .update({ ai_result: aiResult })
      .eq("id", item.id);
    if (retryErr) console.error("inbox ai_result update failed", retryErr);
  }

  return {
    inboxItemId: item.id as string,
    draft,
    phoneE164,
    highlightedFields,
    extractionSource: extraction.source,
    rateLimited,
  };
}
