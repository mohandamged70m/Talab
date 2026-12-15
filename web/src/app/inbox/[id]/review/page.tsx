import { Suspense } from "react";
import ReviewForm, { type DraftView } from "@/components/ReviewForm";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";
import { manualDraft } from "@/lib/extractor/core";

async function ReviewPageInner({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireBusinessPage();
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { id } = await params;
  const supabase = createServiceClient();
  const { data: item } = await supabase
    .from("inbox_items")
    .select("id, raw_text, ai_result, status")
    .eq("id", id)
    .eq("business_id", session.businessId)
    .maybeSingle();

  if (!item) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        <p className="text-lg">لم يتم العثور على هذا الطلب المسوّد.</p>
      </main>
    );
  }

  const ai = (item.ai_result ?? {}) as {
    draft?: DraftView;
    highlightedFields?: string[];
    extractionSource?: "gemini" | "manual";
  };
  const draft: DraftView = ai.draft ?? (manualDraft().draft as DraftView);

  return (
    <main className="flex flex-1 flex-col items-center gap-6 p-8">
      <h1 className="text-3xl font-bold">مراجعة الطلب</h1>
      <ReviewForm
        inboxItemId={item.id as string}
        draft={draft}
        highlightedFields={ai.highlightedFields ?? []}
        extractionSource={ai.extractionSource ?? "manual"}
        rawText={(item.raw_text as string | null) ?? null}
      />
    </main>
  );
}

export default function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <ReviewPageInner params={params} />
    </Suspense>
  );
}
