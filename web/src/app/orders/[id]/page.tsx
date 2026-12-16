import { Suspense } from "react";
import Link from "next/link";
import TransitionButtons from "@/components/TransitionButtons";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";
import { STATUS_FLOW, type OrderStatus } from "@/lib/orders";
import { buildConfirmationMessage, buildWhatsAppLink } from "@/lib/notifier";
import { formatDateTime } from "@/lib/dates";
import { formatCount, formatMoneyEGP } from "@/lib/format";
import { BackIcon } from "@/components/icons";
import PageSkeleton from "@/components/PageSkeleton";
import StatusPill from "@/components/StatusPill";
import { accentLinkCls, whatsappCtaCls } from "@/components/ui";
import { getDictionary, getLocale } from "@/lib/i18n";

const backLinkCls = accentLinkCls;

async function OrderDetailPageInner({ params }: { params: Promise<{ id: string }> }) {
  const [locale, session] = [await getLocale(), await requireBusinessPage()];
  const t = getDictionary(locale);
  const d = t.orderDetail;
  const STATUS_LABELS: Record<string, string> = t.statuses;
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { id } = await params;
  const supabase = createServiceClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, status, address, total, payment_method, notes, created_at, customer:customers(id, name, phone_e164), items:order_items(name, quantity, variant), events:order_events(from_status, to_status, actor_id, created_at)",
    )
    .eq("id", id)
    .eq("business_id", session.businessId)
    .maybeSingle();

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

  const customer = order.customer as unknown as { id: string; name: string | null; phone_e164: string | null } | null;
  const items = (order.items ?? []) as Array<{ name: string; quantity: number | null; variant: string | null }>;
  const events = (order.events ?? []) as Array<{ from_status: string | null; to_status: string; created_at: string }>;
  const waLink = customer?.phone_e164
    ? buildWhatsAppLink(
        customer.phone_e164,
        buildConfirmationMessage({
          customerName: customer.name,
          items,
          total: (order.total as number | null) ?? null,
          address: (order.address as string | null) ?? null,
        }),
      )
    : null;
  const statusLabel = STATUS_LABELS[order.status as string] ?? (order.status as string);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:p-6">
      <Link href="/orders" className={backLinkCls}>
        <BackIcon className="size-5" />
        {d.backToOrders}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 break-words text-[28px] font-bold sm:text-3xl">
          {customer?.name ?? t.unnamedCustomer}
        </h1>
        <StatusPill status={order.status as OrderStatus} label={statusLabel} />
      </div>

      <section
        className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card"
      >
        {customer?.phone_e164 && (
          <p className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm font-semibold text-muted-foreground">{t.customers.customerAria}</span>
            <span dir="ltr" className="tabular-nums font-medium">{customer.phone_e164}</span>
          </p>
        )}
        {typeof order.address === "string" && order.address && (
          <p className="flex items-start justify-between gap-3 px-4 py-3">
            <span className="shrink-0 text-sm font-semibold text-muted-foreground">{d.address}</span>
            <span className="text-end">{order.address}</span>
          </p>
        )}
        {typeof order.payment_method === "string" && order.payment_method && (
          <p className="flex items-start justify-between gap-3 px-4 py-3">
            <span className="shrink-0 text-sm font-semibold text-muted-foreground">{d.payment}</span>
            <span className="text-end">{order.payment_method}</span>
          </p>
        )}
        {typeof order.notes === "string" && order.notes && (
          <p className="flex items-start justify-between gap-3 px-4 py-3">
            <span className="shrink-0 text-sm font-semibold text-muted-foreground">{d.notes}</span>
            <span className="text-end">{order.notes}</span>
          </p>
        )}
        {typeof order.total === "number" && (
          <p className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm font-semibold text-muted-foreground">{d.total}</span>
            <span className="text-lg font-bold tabular-nums text-accent">{formatMoneyEGP(order.total, locale)}</span>
          </p>
        )}
      </section>

      <section aria-labelledby="order-items-heading">
        <h2 id="order-items-heading" className="mb-2 text-xl font-bold">
          {d.itemsHeading}
        </h2>
        {items.length === 0 ? (
          <p className="text-muted-foreground">{d.noItems}</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {items.map((i, idx) => (
              <li key={idx} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium" title={i.name}>{i.name}</span>
                  {i.variant && <span className="block text-sm text-muted-foreground">{i.variant}</span>}
                </span>
                <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-sm font-bold tabular-nums text-accent">
                  ×<span className="sr-only"> </span>{formatCount(i.quantity ?? 1, locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <TransitionButtons
          orderId={order.id as string}
          allowedNext={STATUS_FLOW[order.status as OrderStatus] ?? []}
          locale={locale}
          t={{ transition: t.transition, connectionError: t.connectionError }}
        />
        {waLink && (
          <a href={waLink} target="_blank" rel="noreferrer" className={whatsappCtaCls}>
            {d.whatsappSend}
            <span className="sr-only"> ({t.opensInNewTab})</span>
          </a>
        )}
      </div>

      <section aria-labelledby="order-events-heading">
        <h2 id="order-events-heading" className="mb-2 text-xl font-bold">
          {d.eventsHeading}
        </h2>
        {events.length === 0 ? (
          <p className="text-muted-foreground">{d.noEvents}</p>
        ) : (
          <ol className="relative ms-2 flex flex-col gap-4 border-s border-border ps-5">
            {events.map((e, idx) => (
              <li key={idx} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -start-[1.7rem] top-1.5 size-3 rounded-full border-2 border-background bg-accent"
                />
                <p className="font-semibold">
                  {e.from_status ? `${STATUS_LABELS[e.from_status] ?? e.from_status} ${t.statusFlowArrow} ` : ""}
                  {STATUS_LABELS[e.to_status] ?? e.to_status}
                </p>
                <p className="text-sm tabular-nums text-muted-foreground">{formatDateTime(e.created_at, locale)}</p>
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
