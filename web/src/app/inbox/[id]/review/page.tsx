import { Suspense } from "react";
import ReviewForm, { type DraftView } from "@/components/ReviewForm";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { getCapture } from "@/lib/data/queries";
import { manualDraft } from "@/lib/extractor/core";
import Link from "next/link";
import { BackIcon } from "@/components/icons";
import PageSkeleton from "@/components/PageSkeleton";
import { accentLinkCls } from "@/components/ui";
import { getDictionary, getLocale } from "@/lib/i18n";

async function ReviewPageInner({ params }: { params: Promise<{ id: string }> }) {
  const [locale, session] = [await getLocale(), await requireSellerPage()];
  const t = getDictionary(locale);
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { id } = await params;
  const capture = await getCapture(session.sellerId, id);

  if (!capture || capture.status !== "pending") {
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

  const extraction = capture.extraction;
  const fallback = manualDraft().draft;
  const draft: DraftView = extraction?.draft
    ? {
        customer_name: extraction.draft.customer_name ?? null,
        phone: extraction.draft.phone ?? null,
        address: extraction.draft.address ?? null,
        items: extraction.draft.items ?? [],
        delivery_notes: extraction.draft.delivery_notes ?? null,
        payment_hint: extraction.draft.payment_hint ?? null,
      }
    : (fallback as DraftView);
  const highlightedFields = extraction?.highlightedFields ?? [];
  const extractionSource = extraction?.extractionSource === "gemini" ? "gemini" : "manual";

  return (
    <main className="flex flex-1 flex-col items-center gap-6 px-4 py-8 sm:p-8">
      <h1 className="text-[28px] font-bold sm:text-3xl">{t.review.title}</h1>
      <ReviewForm
        captureId={capture.id}
        draft={draft}
        highlightedFields={highlightedFields}
        extractionSource={extractionSource}
        rawText={capture.raw_text}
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
