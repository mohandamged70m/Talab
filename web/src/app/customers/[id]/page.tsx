import { Suspense } from "react";
import Link from "next/link";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { getCustomerDetail } from "@/lib/data/queries";
import { formatDateTime } from "@/lib/dates";
import { formatCount, formatMoneyEGP } from "@/lib/format";
import { BackIcon } from "@/components/icons";
import PageSkeleton from "@/components/PageSkeleton";
import DeleteCustomerButton from "@/components/DeleteCustomerButton";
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

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:p-6">
      <Link href="/customers" className={backLinkCls}>
        <BackIcon className="size-5" />
        {d.backToCustomers}
      </Link>
      <h1 className="break-words text-[28px] font-bold sm:text-3xl">{customer.name ?? t.unnamed}</h1>
      <p dir="ltr" className="text-start tabular-nums">
        {customer.phone_e164}
      </p>
      {customer.default_address && (
        <p>{d.defaultAddress}: {customer.default_address}</p>
      )}
      {customer.notes && (
        <p>{d.notes}: {customer.notes}</p>
      )}
      <p className="tabular-nums">
        {d.ordersCount}: {formatCount(stats.orders_count, locale)} — {d.totalSpent}: {formatMoneyEGP(stats.lifetime_value, locale)}
      </p>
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
                <Link
                  href={`/orders/${o.id}`}
                  className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                  aria-label={`${d.viewOrderAria} — ${statusLabel}, ${when}`}
                >
                  {statusLabel}
                </Link>
                <span className="text-muted-foreground"> — {when}</span>
                <p className="tabular-nums">{d.total}: {formatMoneyEGP(o.total, locale)}</p>
                <ul>
                  {o.items.map((i) => (
                    <li key={i.id}>
                      {i.name} × <span className="tabular-nums">{formatCount(i.quantity, locale)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </section>

      <DeleteCustomerButton customerId={customer.id} locale={locale} t={{ customerDetail: t.customerDetail, connectionError: t.connectionError }} />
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
