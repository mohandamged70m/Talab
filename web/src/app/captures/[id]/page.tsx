import { Suspense } from "react";
import Link from "next/link";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { getCapture } from "@/lib/data/queries";
import { formatDateTime } from "@/lib/dates";
import { formatCount } from "@/lib/format";
import { BackIcon } from "@/components/icons";
import PageSkeleton from "@/components/PageSkeleton";
import { accentLinkCls } from "@/components/ui";
import { getDictionary, getLocale } from "@/lib/i18n";

async function CaptureDetailPageInner({ params }: { params: Promise<{ id: string }> }) {
  const [locale, session] = [await getLocale(), await requireSellerPage()];
  const t = getDictionary(locale);
  const d = t.captureDetail;
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { id } = await params;
  const capture = await getCapture(session.sellerId, id);
  if (!capture) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-2xl font-bold">{d.notFoundTitle}</h1>
        <p className="text-muted-foreground">{d.notFoundBody}</p>
        <Link href="/orders" className={accentLinkCls}>
          <BackIcon className="size-5" />
          {d.backToOrders}
        </Link>
      </main>
    );
  }

  const sourceLabel = t.inbox.sources[capture.source] ?? capture.source;
  const statusLabel = d.statusLabels[capture.status] ?? capture.status;
  const draft = capture.extraction?.draft;
  const items = draft?.items ?? [];

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:p-6">
      <Link href="/orders" className={accentLinkCls}>
        <BackIcon className="size-5" />
        {d.backToOrders}
      </Link>
      <h1 className="text-[28px] font-bold sm:text-3xl">{d.title}</h1>

      <section className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        <p className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="text-sm font-semibold text-muted-foreground">{d.source}</span>
          <span>{sourceLabel}</span>
        </p>
        <p className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="text-sm font-semibold text-muted-foreground">{d.status}</span>
          <span>{statusLabel}</span>
        </p>
        <p className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="text-sm font-semibold text-muted-foreground">{d.capturedAt}</span>
          <span className="tabular-nums">{formatDateTime(capture.created_at, locale)}</span>
        </p>
        {capture.confirmed_at && (
          <p className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm font-semibold text-muted-foreground">{d.confirmedAt}</span>
            <span className="tabular-nums">{formatDateTime(capture.confirmed_at, locale)}</span>
          </p>
        )}
      </section>

      <section aria-labelledby="capture-raw-heading">
        <h2 id="capture-raw-heading" className="mb-2 text-xl font-bold">
          {d.rawText}
        </h2>
        <div className="rounded-2xl border border-border bg-card p-4">
          {capture.raw_text ? (
            <p className="whitespace-pre-wrap break-words">{capture.raw_text}</p>
          ) : (
            <p className="text-muted-foreground">{d.noRawText}</p>
          )}
        </div>
      </section>

      <section aria-labelledby="capture-extracted-heading">
        <h2 id="capture-extracted-heading" className="mb-2 text-xl font-bold">
          {d.extracted}
        </h2>
        {!draft ? (
          <p className="text-muted-foreground">{d.noExtraction}</p>
        ) : (
          <div className="flex flex-col gap-3">
            <dl className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {draft.customer_name && (
                <div className="flex items-start justify-between gap-3 px-4 py-3">
                  <dt className="shrink-0 text-sm font-semibold text-muted-foreground">{t.reviewForm.customerName}</dt>
                  <dd className="text-end">{draft.customer_name}</dd>
                </div>
              )}
              {draft.phone && (
                <div className="flex items-start justify-between gap-3 px-4 py-3">
                  <dt className="shrink-0 text-sm font-semibold text-muted-foreground">{t.reviewForm.phone}</dt>
                  <dd dir="ltr" className="text-end tabular-nums">{draft.phone}</dd>
                </div>
              )}
              {draft.address && (
                <div className="flex items-start justify-between gap-3 px-4 py-3">
                  <dt className="shrink-0 text-sm font-semibold text-muted-foreground">{t.orderDetail.address}</dt>
                  <dd className="text-end">{draft.address}</dd>
                </div>
              )}
              {draft.delivery_notes && (
                <div className="flex items-start justify-between gap-3 px-4 py-3">
                  <dt className="shrink-0 text-sm font-semibold text-muted-foreground">{t.reviewForm.deliveryNotes}</dt>
                  <dd className="text-end">{draft.delivery_notes}</dd>
                </div>
              )}
              {draft.payment_hint && (
                <div className="flex items-start justify-between gap-3 px-4 py-3">
                  <dt className="shrink-0 text-sm font-semibold text-muted-foreground">{t.orderDetail.payment}</dt>
                  <dd className="text-end">{draft.payment_hint}</dd>
                </div>
              )}
            </dl>
            {items.length > 0 && (
              <section aria-labelledby="capture-items-heading">
                <h3 id="capture-items-heading" className="mb-2 text-lg font-bold">
                  {d.itemsHeading}
                </h3>
                <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                  {items.map((i, idx) => (
                    <li key={idx} className="flex items-center gap-3 px-4 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{i.name}</span>
                        {i.variant && <span className="block text-sm text-muted-foreground">{i.variant}</span>}
                      </span>
                      <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-sm font-bold tabular-nums text-accent">
                        ×{formatCount(i.quantity ?? 1, locale)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export default function CaptureDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" narrow />}>
      <CaptureDetailPageInner params={params} />
    </Suspense>
  );
}
