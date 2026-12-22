import { Suspense } from "react";
import Link from "next/link";
import TransitionButtons from "@/components/TransitionButtons";
import DeleteOrderButton from "@/components/DeleteOrderButton";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { getOrderDetail, getSellerById } from "@/lib/data/queries";
import { STATUS_FLOW } from "@/lib/data/schemas";
import {
  buildWhatsAppLink,
  parseMessageTemplates,
  renderMessageTemplate,
  templateKeyForStatus,
} from "@/lib/notifier";
import { formatDateTime } from "@/lib/dates";
import { formatCount, formatMoneyEGP } from "@/lib/format";
import { BackIcon } from "@/components/icons";
import PageSkeleton from "@/components/PageSkeleton";
import StatusPill from "@/components/StatusPill";
import { accentLinkCls } from "@/components/ui";
import { whatsappCtaCls } from "@/components/ui/button";
import { getDictionary, getLocale } from "@/lib/i18n";

const backLinkCls = accentLinkCls;

async function OrderDetailPageInner({ params }: { params: Promise<{ id: string }> }) {
  const [locale, session] = [await getLocale(), await requireSellerPage()];
  const t = getDictionary(locale);
  const d = t.orderDetail;
  const STATUS_LABELS: Record<string, string> = t.statuses;
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { id } = await params;
  const order = await getOrderDetail(session.sellerId, id);

  if (!order) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-2xl font-bold">{d.notFoundTitle}</h1>
        <p className="text-muted-foreground">{d.notFoundBody}</p>
        <Link href="/orders" className={backLinkCls}>
          <BackIcon className="size-5" />
          {d.backToOrders}
        </Link>
      </main>
    );
  }

  const customer = order.customer;
  const seller = await getSellerById(session.sellerId);
  const templates = parseMessageTemplates(seller?.message_templates);
  const templateKey = templateKeyForStatus(order.status);
  const waLink =
    customer?.phone_e164 && order.status !== "cancelled"
      ? buildWhatsAppLink(
          customer.phone_e164,
          renderMessageTemplate(templates[templateKey], {
            customerName: customer.name,
            items: order.items,
            total: order.total,
            address: customer.default_address,
            orderShortId: order.id.slice(0, 8),
          }),
        )
      : null;
  const sendLabel =
    templateKey === "shipped"
      ? d.whatsappSendShipped
      : templateKey === "delivered"
        ? d.whatsappSendDelivered
        : d.whatsappSend;
  const statusLabel = STATUS_LABELS[order.status] ?? order.status;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:p-6">
      <Link href="/orders" className={backLinkCls}>
        <BackIcon className="size-5" />
        {d.backToOrders}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 break-words text-[28px] font-bold sm:text-3xl">
          {customer ? (
            <Link
              href={`/customers/${customer.id}`}
              className="hover:underline hover:underline-offset-4"
            >
              {customer.name ?? t.unnamed}
            </Link>
          ) : (
            t.unnamedCustomer
          )}
        </h1>
        <StatusPill status={order.status} label={statusLabel} />
      </div>

      <section className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {customer?.phone_e164 && (
          <p className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm font-semibold text-muted-foreground">{d.phone}</span>
            <span dir="ltr" className="tabular-nums font-medium">{customer.phone_e164}</span>
          </p>
        )}
        {customer?.default_address && (
          <p className="flex items-start justify-between gap-3 px-4 py-3">
            <span className="shrink-0 text-sm font-semibold text-muted-foreground">{d.address}</span>
            <span className="text-end">{customer.default_address}</span>
          </p>
        )}
        {order.payment_method && (
          <p className="flex items-start justify-between gap-3 px-4 py-3">
            <span className="shrink-0 text-sm font-semibold text-muted-foreground">{d.payment}</span>
            <span className="text-end">{order.payment_method}</span>
          </p>
        )}
        {order.notes && (
          <p className="flex items-start justify-between gap-3 px-4 py-3">
            <span className="shrink-0 text-sm font-semibold text-muted-foreground">{d.notes}</span>
            <span className="text-end">{order.notes}</span>
          </p>
        )}
        <p className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="text-sm font-semibold text-muted-foreground">{d.subtotal}</span>
          <span className="tabular-nums">{formatMoneyEGP(order.items_subtotal, locale)}</span>
        </p>
        <p className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="text-sm font-semibold text-muted-foreground">{d.deliveryFee}</span>
          <span className="tabular-nums">{formatMoneyEGP(order.delivery_fee, locale)}</span>
        </p>
        <p className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="text-sm font-semibold text-muted-foreground">{d.total}</span>
          <span className="text-lg font-bold tabular-nums text-accent">{formatMoneyEGP(order.total, locale)}</span>
        </p>
      </section>

      {customer && (
        <Link href={`/customers/${customer.id}`} className={backLinkCls}>
          {d.viewCustomer}
        </Link>
      )}
      {order.source_capture && (
        <Link href={`/captures/${order.source_capture.id}`} className={backLinkCls}>
          {d.viewCapture}
        </Link>
      )}

      <section aria-labelledby="order-items-heading">
        <h2 id="order-items-heading" className="mb-2 text-xl font-bold">
          {d.itemsHeading}
        </h2>
        {order.items.length === 0 ? (
          <p className="text-muted-foreground">{d.noItems}</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium" title={i.name}>{i.name}</span>
                  {i.variant && <span className="block text-sm text-muted-foreground">{i.variant}</span>}
                  <span className="block text-sm tabular-nums text-muted-foreground">
                    {formatMoneyEGP(i.unit_price, locale)} × {formatCount(i.quantity, locale)}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-sm font-bold tabular-nums text-accent">
                  ×<span className="sr-only"> </span>{formatCount(i.quantity, locale)}
                </span>
                <span className="shrink-0 tabular-nums font-semibold">
                  {formatMoneyEGP(i.unit_price * i.quantity, locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <TransitionButtons
          orderId={order.id}
          allowedNext={STATUS_FLOW[order.status] ?? []}
          locale={locale}
          t={{ transition: t.transition, connectionError: t.connectionError }}
        />
        {waLink && (
          <a href={waLink} target="_blank" rel="noreferrer" className={whatsappCtaCls}>
            {sendLabel}
            <span className="sr-only"> ({t.opensInNewTab})</span>
          </a>
        )}
        <DeleteOrderButton
          orderId={order.id}
          locale={locale}
          t={{ orderDetail: t.orderDetail, connectionError: t.connectionError }}
        />
      </div>

      <section aria-labelledby="order-events-heading">
        <h2 id="order-events-heading" className="mb-2 text-xl font-bold">
          {d.eventsHeading}
        </h2>
        {order.history.length === 0 ? (
          <p className="text-muted-foreground">{d.noEvents}</p>
        ) : (
          <ol className="relative ms-2 flex flex-col gap-4 border-s border-border ps-5">
            {order.history.map((e) => (
              <li key={e.id} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -start-[1.7rem] top-1.5 size-3 rounded-full border-2 border-background bg-accent"
                />
                <p className="font-semibold">
                  {e.from_status ? `${STATUS_LABELS[e.from_status] ?? e.from_status} ${t.statusFlowArrow} ` : ""}
                  {STATUS_LABELS[e.to_status] ?? e.to_status}
                </p>
                <p className="text-sm tabular-nums text-muted-foreground">{formatDateTime(e.changed_at, locale)}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" narrow />}>
      <OrderDetailPageInner params={params} />
    </Suspense>
  );
}
