import { createServiceClient } from "./supabase";
import { extractDraft, type ExtractInput } from "./extractor/gemini";
import { getMonthlyAiCalls, incrementUsage, monthlyAiLimit } from "./usage";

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

  let mediaPath: string | null = null;
  if (media) {
    mediaPath = `${businessId}/${Date.now()}-${crypto.randomUUID()}.${media.ext}`;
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
  const aiResult = { draft, phoneE164, highlightedFields, extractionSource: extraction.source };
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
