import { Suspense } from "react";
import ReviewForm, { type DraftView } from "@/components/ReviewForm";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { getCapture, getCaptureMediaUrl, listProducts } from "@/lib/data/queries";
import { matchCatalogProduct } from "@/lib/catalog";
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
  const products = (await listProducts(session.sellerId, { activeOnly: true })).map((p) => ({
    id: p.id,
    name: p.name,
    aliases: p.aliases ?? [],
    price: Number(p.price),
  }));
  const rawDraft: DraftView = extraction?.draft
    ? {
        customer_name: extraction.draft.customer_name ?? null,
        phone: extraction.draft.phone ?? null,
        address: extraction.draft.address ?? null,
        items: extraction.draft.items ?? [],
        delivery_notes: extraction.draft.delivery_notes ?? null,
        payment_hint: extraction.draft.payment_hint ?? null,
      }
    : (fallback as DraftView);
  // Prefill line prices from the catalog before the owner ever sees the form;
  // a price the extraction or owner already set always wins.
  const draft: DraftView = {
    ...rawDraft,
    items: rawDraft.items.map((item) => {
      if (item.unit_price != null) return item;
      const match = matchCatalogProduct(item.name, products);
      return match ? { ...item, unit_price: match.product.price } : item;
    }),
  };
  const highlightedFields = extraction?.highlightedFields ?? [];
  const confidence = extraction?.draft?.confidence ?? {};
  const extractionSource = extraction?.extractionSource === "gemini" ? "gemini" : "manual";
  const mediaUrl = capture.media_path
    ? await getCaptureMediaUrl(session.sellerId, capture.media_path).catch(() => null)
    : null;
  const isImage = capture.source === "image";
  const isAudio = capture.source === "audio";

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:p-6" data-capture-view>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold sm:text-3xl">{t.review.title}</h1>
        <Link href="/inbox" className={accentLinkCls}>
          <BackIcon className="size-5" />
          {t.review.backToDrafts}
        </Link>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.15fr]">
        {/* Original message / media (split pane on desktop, stacked on mobile). */}
        <aside aria-labelledby="original-message-heading" className="lg:sticky lg:top-24">
          <div className="rounded-2xl border border-border bg-card p-4">
            <h2 id="original-message-heading" className="font-bold">
              {t.reviewForm.originalMessage}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t.inbox.sources[capture.source] ?? capture.source}
            </p>
            {capture.raw_text ? (
              <p className="mt-3 whitespace-pre-wrap break-words leading-7">{capture.raw_text}</p>
            ) : mediaUrl && isImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL, not optimizable
              <img
                src={mediaUrl}
                alt={t.reviewForm.originalMedia}
                className="mt-3 max-h-[32rem] w-full rounded-xl border border-border object-contain"
              />
            ) : mediaUrl && isAudio ? (
              <audio controls src={mediaUrl} className="mt-3 w-full" aria-label={t.reviewForm.originalMedia}>
                <track kind="captions" />
              </audio>
            ) : (
              <p className="mt-3 text-muted-foreground">{t.reviewForm.noMediaPreview}</p>
            )}
          </div>
        </aside>

        <ReviewForm
          captureId={capture.id}
          draft={draft}
          products={products}
          highlightedFields={highlightedFields}
          confidence={confidence}
          extractionSource={extractionSource}
          rawText={null}
          locale={locale}
          t={{
            reviewForm: t.reviewForm,
            connectionError: t.connectionError,
            unnamed: t.unnamed,
          }}
        />
      </div>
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
