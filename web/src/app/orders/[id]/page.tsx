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
import { getDictionary, getLocale } from "@/lib/i18n";


const backLinkCls =
  "inline-flex min-h-11 items-center gap-1 font-semibold text-accent underline underline-offset-4";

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
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:p-6\">
      <Link href="/orders" className={backLinkCls}>
        <BackIcon className="size-5" />
        {d.backToOrders}
      </Link>
      <h1 className="break-words text-[28px] font-bold sm:text-3xl">{customer?.name ?? t.unnamedCustomer}</h1>
      <p>
        {d.status}: <span className="font-semibold">{statusLabel}</span>
      </p>
      {customer?.phone_e164 && (
        <p dir="ltr" className="text-start tabular-nums">
          {customer.phone_e164}
        </p>
      )}
      {typeof order.address === "string" && order.address && <p>{d.address}: {order.address}</p>}
      {typeof order.payment_method === "string" && order.payment_method && <p>{d.payment}: {order.payment_method}</p>}
      {typeof order.notes === "string" && order.notes && <p>{d.notes}: {order.notes}</p>}
      {typeof order.total === "number" && (
        <p className="tabular-nums">{d.total}: {formatMoneyEGP(order.total, locale)}</p>
      )}

      <section aria-labelledby="order-items-heading">
        <h2 id="order-items-heading" className="mb-2 text-xl font-bold">
          {d.itemsHeading}
        </h2>
        {items.length === 0 ? (
          <p className="text-muted-foreground">{d.noItems}</p>
        ) : (
          <ul>
            {items.map((i, idx) => (
              <li key={idx}>
                {i.name} × <span className="tabular-nums">{formatCount(i.quantity ?? 1, locale)}</span>
                {i.variant ? ` (${i.variant})` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <TransitionButtons orderId={order.id as string} allowedNext={STATUS_FLOW[order.status as OrderStatus]} locale={locale} t={t} />
        {waLink && (
          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center rounded-full bg-green-700 px-4 py-2 font-semibold text-white transition-colors duration-150 hover:bg-green-800 motion-reduce:transition-none"
          >
            {d.whatsappSend}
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
          <ul className="flex flex-col gap-1">
            {events.map((e, idx) => (
              <li key={idx}>
                {e.from_status ? `${STATUS_LABELS[e.from_status] ?? e.from_status} ${t.statusFlowArrow} ` : ""}
                {STATUS_LABELS[e.to_status] ?? e.to_status}
                <span className="text-muted-foreground"> — {formatDateTime(e.created_at, locale)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <OrderDetailPageInner params={params} />
    </Suspense>
  );
}
