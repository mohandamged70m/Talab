import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import OrdersBoard from "@/components/orders-board";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { countPendingCaptures, getOrderDetail, listOrdersBoard } from "@/lib/data/queries";
import { OrderStatusSchema, type OrderStatus, type PaymentStatus } from "@/lib/data/schemas";

const ORDER_STATUSES: OrderStatus[] = [...OrderStatusSchema.options];
import { cairoDateKey } from "@/lib/dates";
import { formatCount } from "@/lib/format";
import PageSkeleton from "@/components/PageSkeleton";
import EmptyState, { EmptyIcon } from "@/components/EmptyState";
import { Input, Select } from "@/components/ui/field";
import { OrdersIcon } from "@/components/icons";
import { buttonCls } from "@/components/ui/button";
import { warnNoticeCls } from "@/components/ui";
import { secondaryCtaCls } from "@/components/ui/button";
import { getDictionary, getLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.orders.title };
}

type OrdersSearch = {
  status?: string;
  q?: string;
  date?: string;
  payment?: string;
  delivery?: string;
  order?: string;
};

async function OrdersPageInner({ searchParams }: { searchParams: Promise<OrdersSearch> }) {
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

  const sp = await searchParams;
  const activeStatus =
    sp.status && ORDER_STATUSES.includes(sp.status as OrderStatus)
      ? (sp.status as OrderStatus)
      : undefined;
  const activeToday = sp.date === "today";
  const paymentParam = sp.payment;
  const paymentStatus: PaymentStatus | undefined =
    paymentParam === "paid" || paymentParam === "unpaid" ? paymentParam : undefined;
  const codDue = paymentParam === "cod_due";
  const deliveryDate = sp.delivery && /^\d{4}-\d{2}-\d{2}$/.test(sp.delivery) ? sp.delivery : undefined;
  const hasFilters = Boolean(sp.q?.trim() || activeStatus || activeToday || paymentParam || deliveryDate);

  const [orders, staleDrafts, drawerOrder] = await Promise.all([
    listOrdersBoard(session.sellerId, {
      status: activeStatus,
      q: sp.q?.trim() || undefined,
      date: activeToday ? "today" : undefined,
      paymentStatus,
      codDue,
      deliveryDate,
    }),
    countPendingCaptures(session.sellerId),
    sp.order ? getOrderDetail(session.sellerId, sp.order).catch(() => null) : Promise.resolve(null),
  ]);

  const formParams = new URLSearchParams();
  if (activeStatus) formParams.set("status", activeStatus);
  if (sp.q?.trim()) formParams.set("q", sp.q.trim());
  if (activeToday) formParams.set("date", "today");
  if (paymentParam) formParams.set("payment", paymentParam);
  if (deliveryDate) formParams.set("delivery", deliveryDate);

  /** Same filters, one status swapped: the quick chips never drop the rest. */
  const chipHref = (status?: OrderStatus) => {
    const p = new URLSearchParams(formParams);
    if (status) p.set("status", status);
    else p.delete("status");
    const qs = p.toString();
    return qs ? `/orders?${qs}` : "/orders";
  };
  const chipCls = (active: boolean) =>
    cn(
      "inline-flex min-h-8 items-center rounded-full border px-3 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none",
      active
        ? "border-accent bg-accent-soft text-accent"
        : "border-border bg-card hover:border-accent hover:text-accent",
    );

  const clearHref = "/orders";
  const tomorrowKey = (() => {
    const [y, m, d] = cairoDateKey().split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  })();

  return (
    <main className="mx-auto flex w-full max-w-[110rem] flex-col gap-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold sm:text-3xl">{o.title}</h1>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/orders/export${activeStatus ? `?status=${activeStatus}` : ""}`}
            className={secondaryCtaCls}
          >
            {o.exportCsv}
          </a>
          <a
            href={`/api/orders/export?format=courier${activeStatus ? `&status=${activeStatus}` : ""}`}
            className={secondaryCtaCls}
          >
            {o.exportCourier}
          </a>
          <a
            href={`/api/orders/export?format=bosta${activeStatus ? `&status=${activeStatus}` : ""}`}
            className={secondaryCtaCls}
          >
            {o.exportBosta}
          </a>
        </div>
      </div>

      {staleDrafts > 0 && (
        <p className={warnNoticeCls}>
          {o.staleDraftsPre} <span className="tabular-nums">{formatCount(staleDrafts, locale)}</span>{" "}
          {o.staleDraftsPost}{" "}
          <Link href="/inbox" className="font-semibold underline underline-offset-4">
            {o.reviewDrafts}
          </Link>
        </p>
      )}

      {/* Sticky filter bar: status chips first (the common move), then the
          search form. Kept within the page margins so it reads as one band. */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-4 flex flex-col gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:top-[var(--topbar-height)]">
        <nav aria-label={o.statusFilterAria} className="flex flex-wrap gap-1.5">
          <Link
            href={chipHref()}
            aria-current={!activeStatus ? "page" : undefined}
            className={chipCls(!activeStatus)}
          >
            {o.allStatuses}
          </Link>
          {ORDER_STATUSES.map((s) => (
            <Link
              key={s}
              href={chipHref(s)}
              aria-current={activeStatus === s ? "page" : undefined}
              className={chipCls(activeStatus === s)}
            >
              {STATUS_LABELS[s]}
            </Link>
          ))}
        </nav>

        <form
          role="search"
          className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_10rem_auto]"
        >
          <div className="col-span-2 flex min-w-0 flex-col gap-1 sm:col-span-1">
            <label htmlFor="order-search" className="text-xs font-semibold text-muted-foreground">
              {o.searchAria}
            </label>
            <Input
              id="order-search"
              name="q"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              defaultValue={sp.q ?? ""}
              placeholder={o.searchPlaceholder}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor="order-payment-filter"
              className="text-xs font-semibold text-muted-foreground"
            >
              {o.paymentFilter}
            </label>
            <Select id="order-payment-filter" name="payment" defaultValue={paymentParam ?? ""}>
              <option value="">{o.paymentAny}</option>
              <option value="paid">{o.paymentPaid}</option>
              <option value="unpaid">{o.paymentUnpaid}</option>
              <option value="cod_due">{o.paymentCodDue}</option>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor="order-delivery-filter"
              className="text-xs font-semibold text-muted-foreground"
            >
              {o.deliveryDate}
            </label>
            <Input
              id="order-delivery-filter"
              name="delivery"
              type="date"
              defaultValue={deliveryDate ?? ""}
            />
          </div>
          {activeStatus && <input type="hidden" name="status" value={activeStatus} />}
          {activeToday && <input type="hidden" name="date" value="today" />}
          <button
            type="submit"
            className={`${buttonCls({ variant: "primary", size: "md" })} col-span-2 sm:col-span-1`}
          >
            {o.search}
          </button>
        </form>
      </div>

      <p className="text-sm text-muted-foreground">
        <span className="tabular-nums font-semibold text-foreground">
          {formatCount(orders.length, locale)}
        </span>{" "}
        {o.resultsCount}
      </p>

      {(hasFilters || activeToday) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {activeToday && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 font-semibold text-accent">
              {o.todayFilter}
            </span>
          )}
          {deliveryDate && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 font-semibold text-accent">
              {o.deliveryDate}: <span className="tabular-nums">{deliveryDate}</span>
            </span>
          )}
          <Link
            href={`/orders?delivery=${tomorrowKey}`}
            className="inline-flex min-h-8 items-center rounded-full border border-border bg-card px-3 font-semibold hover:border-accent hover:text-accent"
          >
            {o.tomorrow}
          </Link>
          <Link href={clearHref} className="font-semibold text-accent underline underline-offset-4">
            {o.clearFilters}
          </Link>
        </div>
      )}

      {orders.length === 0 ? (
        hasFilters ? (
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
        )
      ) : (
        <OrdersBoard
          orders={orders}
          locale={locale}
          statusLabels={STATUS_LABELS}
          drawerOrder={drawerOrder}
          labels={{
            viewKanban: o.viewKanban,
            viewTable: o.viewTable,
            viewBoardAria: o.viewBoardAria,
            total: o.total,
            customerColumn: o.customerColumn,
            statusColumn: t.orderDetail.status,
            whatsappConfirm: o.whatsappConfirm,
            moveTo: o.moveTo,
            selectOrder: o.selectOrder,
            bulkSelected: o.bulkSelected,
            bulkMove: o.bulkMove,
            markPaid: o.markPaid,
            markUnpaid: o.markUnpaid,
            clearSelection: o.clearSelection,
            saveFilter: o.saveFilter,
            deleteFilter: o.deleteFilter,
            orderDetails: o.orderDetails,
            markCollected: o.markCollected,
            markedPaid: o.markedPaid,
            paymentPaid: o.paymentPaid,
            paymentUnpaid: o.paymentUnpaid,
            paymentCodDue: o.paymentCodDue,
            undo: o.undo,
            paidAt: o.paidAt,
            deliveryDate: o.deliveryDate,
            dragHint: o.dragHint,
            bulkDone: o.bulkDone,
            bulkPartial: o.bulkPartial,
            unnamedCustomer: t.unnamedCustomer,
            unnamed: t.unnamed,
            connectionError: t.connectionError,
            opensInNewTab: t.opensInNewTab,
            viewCustomer: t.orderDetail.viewCustomer,
            viewCapture: t.orderDetail.viewCapture,
            itemsHeading: t.orderDetail.itemsHeading,
            noItems: t.orderDetail.noItems,
            eventsHeading: t.orderDetail.eventsHeading,
            noEvents: t.orderDetail.noEvents,
            statusFlowArrow: t.statusFlowArrow,
            subtotal: t.orderDetail.subtotal,
            deliveryFeeLabel: t.orderDetail.deliveryFee,
            notes: t.orderDetail.notes,
            payment: t.orderDetail.payment,
            address: t.orderDetail.address,
            phone: t.orderDetail.phone,
            undoneMove: o.undoneMove,
            undoMoveLabel: t.transition.undoMove,
            savedFilters: o.savedFilters,
          }}
        />
      )}
    </main>
  );
}

export default function OrdersPage({ searchParams }: { searchParams: Promise<OrdersSearch> }) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <OrdersPageInner searchParams={searchParams} />
    </Suspense>
  );
}
