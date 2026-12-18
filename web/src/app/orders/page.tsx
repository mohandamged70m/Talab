import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import TransitionButtons from "@/components/TransitionButtons";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { countPendingCaptures, listOrdersBoard } from "@/lib/data/queries";
import { STATUS_FLOW, type OrderStatus } from "@/lib/data/schemas";
import { buildConfirmationMessage, buildWhatsAppLink } from "@/lib/notifier";
import { formatDateTime } from "@/lib/dates";
import { formatCount, formatMoneyEGP } from "@/lib/format";
import PageSkeleton from "@/components/PageSkeleton";
import StatusPill from "@/components/StatusPill";
import EmptyState, { EmptyIcon } from "@/components/EmptyState";
import { OrdersIcon } from "@/components/icons";
import { secondaryCtaCls, warnNoticeCls, whatsappCtaCls } from "@/components/ui";
import { getDictionary, getLocale } from "@/lib/i18n";

const STATUSES: OrderStatus[] = ["new", "preparing", "shipped", "delivered", "cancelled"];

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.orders.title };
}

async function OrdersPageInner({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; date?: string }>;
}) {
  const [locale, session] = [await getLocale(), await requireSellerPage()];
  const t = getDictionary(locale);
  const o = t.orders;
  const STATUS_LABELS: Record<OrderStatus, string> = {
    new: t.statuses.new,
    preparing: t.statuses.preparing,
    shipped: t.statuses.shipped,
    delivered: t.statuses.delivered,
    cancelled: t.statuses.cancelled,
  };
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { status, q, date } = await searchParams;
  const activeStatus =
    status && STATUSES.includes(status as OrderStatus) ? (status as OrderStatus) : undefined;
  const activeToday = date === "today";
  const hasFilters = Boolean(q?.trim() || activeStatus || activeToday);

  const [orders, staleDrafts] = await Promise.all([
    listOrdersBoard(session.sellerId, {
      status: activeStatus,
      q: q?.trim() || undefined,
      date: activeToday ? "today" : undefined,
    }),
    countPendingCaptures(session.sellerId),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold sm:text-3xl">{o.title}</h1>
        <a
          href={`/api/orders/export${activeStatus ? `?status=${activeStatus}` : ""}`}
          className={secondaryCtaCls}
        >
          {o.exportCsv}
        </a>
      </div>

      {staleDrafts > 0 && (
        <p className={warnNoticeCls}>
          {o.staleDraftsPre} <span className="tabular-nums">{formatCount(staleDrafts, locale)}</span> {o.staleDraftsPost}{" "}
          <Link href="/inbox" className="font-semibold underline underline-offset-4">
            {o.reviewDrafts}
          </Link>
        </p>
      )}

      {activeToday && (
        <p className="rounded-xl border border-border bg-card p-3 text-sm font-medium">
          {o.todayFilter} —{" "}
          <Link href="/orders" className="font-semibold text-accent underline underline-offset-4">
            {o.clearDateFilter}
          </Link>
        </p>
      )}

      <form className="flex flex-wrap gap-2" role="search">
        <label htmlFor="order-search" className="sr-only">
          {o.searchAria}
        </label>
        <input
          id="order-search"
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          defaultValue={q ?? ""}
          placeholder={o.searchPlaceholder}
          className="min-w-0 flex-1 basis-44 rounded-xl border border-border bg-card p-3 text-base transition-colors duration-150 focus:border-accent"
        />
        <label htmlFor="order-status-filter" className="sr-only">
          {o.statusFilterAria}
        </label>
        <select
          id="order-status-filter"
          name="status"
          defaultValue={activeStatus ?? ""}
          className="min-h-11 basis-32 rounded-xl border border-border bg-card p-3 text-base transition-colors duration-150 focus:border-accent sm:basis-auto"
        >
          <option value="">{o.allStatuses}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        {activeToday && <input type="hidden" name="date" value="today" />}
        <button
          type="submit"
          className="inline-flex min-h-11 flex-1 basis-20 items-center justify-center rounded-full bg-accent px-5 py-3 font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none sm:flex-none"
        >
          {o.search}
        </button>
      </form>

      {orders.length === 0 &&
        (hasFilters ? (
          <EmptyState
            icon={
              <EmptyIcon>
                <OrdersIcon className="size-6" />
              </EmptyIcon>
            }
            text={o.noResults}
            href="/orders"
            cta={o.clearFilters}
          />
        ) : (
          <EmptyState
            icon={
              <EmptyIcon>
                <OrdersIcon className="size-6" />
              </EmptyIcon>
            }
            text={o.empty}
            href="/capture"
            cta={o.firstOrder}
          />
        ))}

      {STATUSES.filter((s) => orders.some((ord) => ord.status === s)).map((s) => (
        <section key={s}>
          <h2 className="mb-2 text-xl font-bold">
            {STATUS_LABELS[s]} (<span className="tabular-nums">{formatCount(orders.filter((ord) => ord.status === s).length, locale)}</span>)
          </h2>
          <div className="flex flex-col gap-3">
            {orders
              .filter((ord) => ord.status === s)
              .map((ord) => {
                const waLink = ord.customer?.phone_e164
                  ? buildWhatsAppLink(
                      ord.customer.phone_e164,
                      buildConfirmationMessage({
                        customerName: ord.customer.name,
                        items: ord.items,
                        total: ord.total,
                        address: ord.customer.default_address,
                      }),
                    )
                  : null;
                return (
                  <article
                    key={ord.id}
                    className="rounded-2xl border border-border bg-card p-4 transition-shadow duration-150 hover:shadow-lift motion-reduce:transition-none"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/orders/${ord.id}`}
                        className="inline-flex min-h-11 min-w-0 items-center text-lg font-bold hover:underline hover:underline-offset-4"
                        aria-label={`${t.orders.orderAriaMiddle} ${ord.customer?.name ?? t.unnamedCustomer} — ${STATUS_LABELS[ord.status]}, ${formatDateTime(ord.created_at, locale)}`}
                      >
                        {ord.customer?.name ?? t.unnamedCustomer}
                      </Link>
                      <StatusPill status={ord.status} label={STATUS_LABELS[ord.status]} />
                      <span dir="ltr" className="ms-auto tabular-nums text-muted-foreground">
                        {ord.customer?.phone_e164 ?? ""}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="text-sm text-muted-foreground">{formatDateTime(ord.created_at, locale)}</p>
                      {ord.customer && (
                        <Link
                          href={`/customers/${ord.customer.id}`}
                          className="text-sm font-semibold text-accent underline underline-offset-4"
                        >
                          {t.orderDetail.viewCustomer}
                        </Link>
                      )}
                    </div>
                    {ord.items.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {ord.items.map((i) => (
                          <li
                            key={i.id}
                            className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-sm"
                          >
                            <span className="font-medium">{i.name}</span>
                            {i.variant && <span className="text-muted-foreground">· {i.variant}</span>}
                            <span className="tabular-nums font-bold text-accent">×{formatCount(i.quantity, locale)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-2 font-bold tabular-nums">
                      {t.orders.total}: {formatMoneyEGP(ord.total, locale)}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-border pt-3">
                      <TransitionButtons
                        orderId={ord.id}
                        allowedNext={STATUS_FLOW[ord.status]}
                        locale={locale}
                        t={{ transition: t.transition, connectionError: t.connectionError }}
                      />
                      {waLink && (
                        <a href={waLink} target="_blank" rel="noreferrer" className={whatsappCtaCls}>
                          {t.orders.whatsappConfirm}
                          <span className="sr-only"> ({t.opensInNewTab})</span>
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
          </div>
        </section>
      ))}
    </main>
  );
}

export default function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; date?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <OrdersPageInner searchParams={searchParams} />
    </Suspense>
  );
}
