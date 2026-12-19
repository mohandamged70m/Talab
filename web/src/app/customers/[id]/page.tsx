import { Suspense } from "react";
import Link from "next/link";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { getCustomerDetail } from "@/lib/data/queries";
import { formatDateTime } from "@/lib/dates";
import { formatCount, formatMoneyEGP } from "@/lib/format";
import { BackIcon } from "@/components/icons";
import CustomerEditor from "@/components/customer-editor";
import PaymentBadge from "@/components/payment-badge";
import ReorderButton from "@/components/reorder-button";
import PageSkeleton from "@/components/PageSkeleton";
import StatusPill from "@/components/StatusPill";
import DeleteCustomerButton from "@/components/DeleteCustomerButton";
import { Badge } from "@/components/ui/badge";
import { accentLinkCls } from "@/components/ui";
import { getDictionary, getLocale } from "@/lib/i18n";

const backLinkCls = accentLinkCls;

async function CustomerDetailPageInner({ params }: { params: Promise<{ id: string }> }) {
  const [locale, session] = [await getLocale(), await requireSellerPage()];
  const t = getDictionary(locale);
  const d = t.customerDetail;
  const STATUS_LABELS: Record<string, string> = t.statuses;
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { id } = await params;
  const detail = await getCustomerDetail(session.sellerId, id);
  if (!detail) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-2xl font-bold">{d.notFoundTitle}</h1>
        <p className="text-muted-foreground">{d.notFoundBody}</p>
        <Link href="/customers" className={backLinkCls}>
          <BackIcon className="size-5" />
          {d.backToCustomers}
        </Link>
      </main>
    );
  }

  const { customer, stats, orders } = detail;
  const avgBasket = stats.orders_count > 0 ? stats.lifetime_value / stats.orders_count : 0;
  const statTiles = [
    { label: d.totalSpent, value: formatMoneyEGP(stats.lifetime_value, locale) },
    { label: d.ordersCount, value: formatCount(stats.orders_count, locale) },
    { label: d.avgBasket, value: formatMoneyEGP(avgBasket, locale) },
    {
      label: d.lastOrderAt,
      value: stats.last_order_at ? formatDateTime(stats.last_order_at, locale) : "—",
    },
  ];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 sm:p-6">
      <Link href="/customers" className={backLinkCls}>
        <BackIcon className="size-5" />
        {d.backToCustomers}
      </Link>

      <div>
        <h1 className="break-words text-[28px] font-bold sm:text-3xl">
          {customer.name ?? t.unnamed}
        </h1>
        <p dir="ltr" className="mt-1 text-start tabular-nums text-muted-foreground">
          {customer.phone_e164}
        </p>
        {customer.default_address && (
          <p className="mt-1">
            {d.defaultAddress}: {customer.default_address}
          </p>
        )}
        {(customer.tags ?? []).length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {(customer.tags ?? []).map((tag) => (
              <li key={tag}>
                <Badge variant="accent">{tag}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={d.historyHeading}>
        {statTiles.map(({ label, value }) => (
          <li key={label} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-sm font-semibold text-muted-foreground">{label}</p>
            <p className="mt-1 truncate text-lg font-bold tabular-nums" title={value}>
              {value}
            </p>
          </li>
        ))}
      </ul>

      <ReorderButton
        customerId={customer.id}
        locale={locale}
        label={d.reorder}
        hint={d.reorderHint}
        noOrdersLabel={d.noOrders}
        connectionError={t.connectionError}
      />

      <CustomerEditor
        customerId={customer.id}
        initialTags={customer.tags ?? []}
        initialNotes={customer.notes}
        locale={locale}
        labels={{
          tags: d.tags,
          tagsHint: d.tagsHint,
          addTagPlaceholder: d.addTagPlaceholder,
          addTag: d.addTag,
          saveTags: d.saveTags,
          tagsSaved: d.tagsSaved,
          notes: d.notes,
          saveNotes: d.saveNotes,
          notesSaved: d.notesSaved,
          connectionError: t.connectionError,
        }}
      />

      <Link
        href={`/orders?q=${encodeURIComponent(customer.phone_e164)}`}
        className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent underline underline-offset-4"
      >
        {d.allOrders}
      </Link>

      <section aria-labelledby="order-history-heading">
        <h2 id="order-history-heading" className="mb-2 text-xl font-bold">
          {d.historyHeading}
        </h2>
        {orders.length === 0 && <p className="text-muted-foreground">{d.noOrders}</p>}
        <ul className="flex flex-col gap-3">
          {orders.map((o) => {
            const statusLabel = STATUS_LABELS[o.status] ?? o.status;
            const when = formatDateTime(o.created_at, locale);
            return (
              <li key={o.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/orders/${o.id}`}
                    className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                    aria-label={`${d.viewOrderAria} — ${statusLabel}, ${when}`}
                  >
                    {statusLabel}
                  </Link>
                  <StatusPill status={o.status} label={statusLabel} />
                  <PaymentBadge
                    status={o.payment_status}
                    paidLabel={t.orders.paymentPaid}
                    unpaidLabel={t.orders.paymentUnpaid}
                  />
                  <span className="text-sm tabular-nums text-muted-foreground">{when}</span>
                </div>
                <p className="tabular-nums">
                  {d.total}: {formatMoneyEGP(o.total, locale)}
                </p>
                {o.items.length > 0 && (
                  <ul className="mt-1 flex flex-wrap gap-1.5">
                    {o.items.map((i) => (
                      <li
                        key={i.id}
                        className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-sm"
                      >
                        {i.name} × <span className="tabular-nums">{formatCount(i.quantity, locale)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <DeleteCustomerButton
        customerId={customer.id}
        locale={locale}
        t={{ customerDetail: t.customerDetail, connectionError: t.connectionError }}
      />
    </main>
  );
}

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" narrow />}>
      <CustomerDetailPageInner params={params} />
    </Suspense>
  );
}
