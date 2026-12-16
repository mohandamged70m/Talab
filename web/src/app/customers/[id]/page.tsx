import { Suspense } from "react";
import Link from "next/link";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";
import { formatDateTime } from "@/lib/dates";
import { formatCount, formatMoneyEGP } from "@/lib/format";
import { BackIcon } from "@/components/icons";
import PageSkeleton from "@/components/PageSkeleton";
import { accentLinkCls } from "@/components/ui";
import { getDictionary, getLocale } from "@/lib/i18n";

const backLinkCls = accentLinkCls;

async function CustomerDetailPageInner({ params }: { params: Promise<{ id: string }> }) {
  const [locale, session] = [await getLocale(), await requireBusinessPage()];
  const t = getDictionary(locale);
  const d = t.customerDetail;
  const STATUS_LABELS: Record<string, string> = t.statuses;
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { id } = await params;
  const supabase = createServiceClient();

  const { data: customer } = await supabase
    .from("customers")
    .select("id, name, phone_e164, default_address, notes, created_at")
    .eq("id", id)
    .eq("business_id", session.businessId)
    .maybeSingle();
  if (!customer) {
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

  const PAGE = 500;
  const list: Array<{
    id: string;
    status: string;
    total: number | null;
    created_at: string;
    items: Array<{ name: string; quantity: number | null }> | null;
  }> = [];
  for (let from = 0; ; from += PAGE) {
    const { data: orders } = await supabase
      .from("orders")
      .select("id, status, total, created_at, items:order_items(name, quantity)")
      .eq("business_id", session.businessId)
      .eq("customer_id", id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE - 1);
    const rows = (orders ?? []) as unknown as typeof list;
    list.push(...rows);
    if (rows.length < PAGE) break;
  }
  const spent = list.reduce(
    (s, o) => s + (o.status !== "cancelled" && typeof o.total === "number" ? o.total : 0),
    0,
  );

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
      {typeof customer.default_address === "string" && customer.default_address && (
        <p>{d.defaultAddress}: {customer.default_address}</p>
      )}
      <p className="tabular-nums">
        {d.ordersCount}: {formatCount(list.length, locale)} — {d.totalSpent}: {formatMoneyEGP(spent, locale)}
      </p>

      <section aria-labelledby="order-history-heading">
        <h2 id="order-history-heading" className="mb-2 text-xl font-bold">
          {d.historyHeading}
        </h2>
        {list.length === 0 && <p className="text-muted-foreground">{d.noOrders}</p>}
        <ul className="flex flex-col gap-3">
          {list.map((o) => {
            const statusLabel = STATUS_LABELS[o.status as string] ?? (o.status as string);
            const when = formatDateTime(o.created_at as string, locale);
            return (
              <li key={o.id as string} className="rounded-2xl border border-border bg-card p-4">
                <Link
                  href={`/orders/${o.id}`}
                  className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                  aria-label={`${d.viewOrderAria} — ${statusLabel}, ${when}`}
                >
                  {statusLabel}
                </Link>
                <span className="text-muted-foreground"> — {when}</span>
                {typeof o.total === "number" && (
                  <p className="tabular-nums">{d.total}: {formatMoneyEGP(o.total, locale)}</p>
                )}
                <ul>
                  {((o.items ?? []) as Array<{ name: string; quantity: number | null }>).map((i, idx) => (
                    <li key={idx}>
                      {i.name} × <span className="tabular-nums">{formatCount(i.quantity ?? 1, locale)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </section>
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
