import { Suspense } from "react";
import type { Metadata } from "next";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { listPendingCaptures } from "@/lib/data/queries";
import DraftQueue, { type DraftQueueItem } from "@/components/draft-queue";
import PageSkeleton from "@/components/PageSkeleton";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.inbox.title };
}

/** Pending captures awaiting owner review/confirmation, with bulk review. */
async function InboxPageInner() {
  const [locale, session] = [await getLocale(), await requireSellerPage()];
  const t = getDictionary(locale);
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const captures = await listPendingCaptures(session.sellerId);
  const drafts: DraftQueueItem[] = captures.map((c) => {
    const draft = c.extraction?.draft;
    return {
      id: c.id,
      source: c.source,
      rawText: c.raw_text,
      createdAt: c.created_at,
      itemCount: draft?.items?.length ?? 0,
      needsReview: (c.extraction?.highlightedFields ?? []).length > 0,
      payload: {
        customer_name: draft?.customer_name ?? null,
        phone: draft?.phone ?? null,
        address: draft?.address ?? null,
        items: (draft?.items ?? []).map((i) => ({
          name: i.name,
          quantity: Number(i.quantity ?? 1),
          variant: i.variant ?? null,
          // Bulk confirm has no price editor: let the server match the
          // catalog, and refuse rather than create a zero-total order.
          unit_price: null,
        })),
        delivery_fee: 0,
        delivery_notes: draft?.delivery_notes ?? null,
        payment_hint: draft?.payment_hint ?? null,
      },
    };
  });

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:p-6">
      <h1 className="text-[28px] font-bold sm:text-3xl">{t.inbox.title}</h1>
      <DraftQueue
        drafts={drafts}
        locale={locale}
        labels={{
          empty: t.inbox.empty,
          captureNew: t.inbox.captureNew,
          voiceNote: t.inbox.voiceNote,
          uploadedImage: t.inbox.uploadedImage,
          extractedSuffix: t.inbox.extractedSuffix,
          reviewAndConfirm: t.inbox.reviewAndConfirm,
          sources: t.inbox.sources,
          selectDraft: t.inbox.selectDraft,
          selectAll: t.inbox.selectAll,
          bulkConfirm: t.inbox.bulkConfirm,
          bulkDiscard: t.inbox.bulkDiscard,
          bulkConfirmDone: t.inbox.bulkConfirmDone,
          bulkDiscardDone: t.inbox.bulkDiscardDone,
          undo: t.inbox.undo,
          bulkPartial: t.orders.bulkPartial,
          needsReply: t.inbox.needsReply,
          needsReview: t.inbox.needsReview,
          bulkNeedsReview: t.inbox.bulkNeedsReview,
          unpricedItems: t.inbox.unpricedItems,
          connectionError: t.connectionError,
        }}
      />
    </main>
  );
}

export default function InboxPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <InboxPageInner />
    </Suspense>
  );
}
