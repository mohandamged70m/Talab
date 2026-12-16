import { Suspense } from "react";
import ReviewForm, { type DraftView } from "@/components/ReviewForm";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";
import { manualDraft } from "@/lib/extractor/core";
import Link from "next/link";
import { BackIcon } from "@/components/icons";
import PageSkeleton from "@/components/PageSkeleton";
import { accentLinkCls } from "@/components/ui";
import { getDictionary, getLocale } from "@/lib/i18n";

async function ReviewPageInner({ params }: { params: Promise<{ id: string }> }) {
  const [locale, session] = [await getLocale(), await requireBusinessPage()];
  const t = getDictionary(locale);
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
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-2xl font-bold">{t.review.notFoundTitle}</h1>
        <p className="text-muted-foreground">{t.review.notFoundBody}</p>
        <Link href="/inbox" className={accentLinkCls}>
          <BackIcon className="size-5" />
          {t.review.backToDrafts}
        </Link>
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
    <main className="flex flex-1 flex-col items-center gap-6 px-4 py-8 sm:p-8">
      <h1 className="text-[28px] font-bold sm:text-3xl">{t.review.title}</h1>
      <ReviewForm
        inboxItemId={item.id as string}
        draft={draft}
        highlightedFields={ai.highlightedFields ?? []}
        extractionSource={ai.extractionSource ?? "manual"}
        rawText={(item.raw_text as string | null) ?? null}
        locale={locale}
        t={{
          reviewForm: t.reviewForm,
          connectionError: t.connectionError,
          unnamed: t.unnamed,
        }}
      />
    </main>
  );
}

export default function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <ReviewPageInner params={params} />
    </Suspense>
  );
}
