import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { getDailySummary } from "@/lib/data/queries";
import { formatCairoDate } from "@/lib/dates";
import { getDictionary, getLocale, intlLocale } from "@/lib/i18n";
import { CaptureIcon, ForwardIcon, OrdersIcon } from "@/components/icons";
import StatusPill from "@/components/StatusPill";
import SummaryActions from "@/components/summary-actions";
import { formatMoneyEGP } from "@/lib/format";
import EmptyState from "@/components/EmptyState";
import { primaryCtaCls as primaryCta, secondaryCtaCls as secondaryCta } from "@/components/ui/button";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.summary.title };
}

async function SummaryPageInner() {
  const [locale, session] = [await getLocale(), await requireSellerPage()];
  const tAll = getDictionary(locale);
  const t = tAll.summary;
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const s = await getDailySummary(session.sellerId);
  const maxQuantity = s.topItems[0]?.quantity ?? 0;
  const numberFmt = new Intl.NumberFormat(intlLocale(locale));
  const currencyFmt = new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: 0,
  });
  const now = new Date();
  const todayOrdersHref = "/orders?date=today";
  const reportText = [
    `${t.title} — ${formatCairoDate(locale, now)}`,
    `${t.ordersToday}: ${numberFmt.format(s.ordersToday)}`,
    `${t.revenueToday}: ${currencyFmt.format(s.revenueToday)}`,
    `${t.collectedToday}: ${formatMoneyEGP(s.collectedToday, locale)}`,
    `${t.codOutstanding}: ${formatMoneyEGP(s.codOutstanding, locale)}`,
    ...(s.codOrders.length > 0
      ? [
          t.codList + ":",
          ...s.codOrders.map(
            (r) => `- ${r.customerName ?? tAll.unnamed}: ${formatMoneyEGP(r.total, locale)}`,
          ),
        ]
      : []),
    ...(s.prepItems.length > 0
      ? [
          t.prepList + ":",
          ...s.prepItems.map(
            (i) => `- ${i.name}${i.variant ? ` (${i.variant})` : ""} ×${numberFmt.format(i.quantity)}`,
          ),
        ]
      : []),
    ...(s.tomorrowDeliveries.length > 0
      ? [
          t.tomorrowDeliveries + ":",
          ...s.tomorrowDeliveries.map(
            (r) => `- ${r.customerName ?? tAll.unnamed}: ${formatMoneyEGP(r.total, locale)}`,
          ),
        ]
      : []),
  ].join("\n");

  return (
    <main data-report className="flex w-full flex-col gap-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold sm:text-3xl">{t.title}</h1>
          <p className="mt-1 text-muted-foreground">
            <time dateTime={now.toISOString()}>{formatCairoDate(locale, now)}</time>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/capture" className={primaryCta}>
            <CaptureIcon className="size-5" />
            {t.captureNew}
          </Link>
          <Link href={todayOrdersHref} className={secondaryCta}>
            <OrdersIcon className="size-5" />
            {tAll.nav.orders}
          </Link>
          <SummaryActions
            reportText={reportText}
            printLabel={t.printReport}
            shareLabel={t.shareReport}
            copiedLabel={t.reportCopied}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2 lg:grid-cols-4">
        <Link
          href={todayOrdersHref}
          aria-label={t.viewTodayOrdersAria}
          className="block rounded-2xl border border-border bg-card p-5 transition duration-150 hover:border-accent hover:shadow-lift motion-reduce:transition-none"
        >
          <p className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <OrdersIcon className="size-4 text-accent" />
            {t.ordersToday}
          </p>
          <p className="mt-2 text-[26px] font-bold tabular-nums min-[420px]:text-4xl">{numberFmt.format(s.ordersToday)}</p>
        </Link>
        <Link
          href={todayOrdersHref}
          aria-label={t.viewTodayOrdersAria}
          className="block rounded-2xl border border-border bg-card p-5 transition duration-150 hover:border-accent hover:shadow-lift motion-reduce:transition-none"
        >
          <p className="text-sm font-semibold text-muted-foreground">{t.revenueToday}</p>
          <p className="mt-2 text-[26px] font-bold tabular-nums text-accent min-[420px]:text-4xl">{currencyFmt.format(s.revenueToday)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.revenueFromPre} {numberFmt.format(s.revenueOrdersCount)} {t.revenueFromPost}
          </p>
        </Link>
        <Link
          href="/orders?payment=paid"
          className="block rounded-2xl border border-border bg-card p-5 transition duration-150 hover:border-accent hover:shadow-lift motion-reduce:transition-none"
        >
          <p className="text-sm font-semibold text-muted-foreground">{t.collectedToday}</p>
          <p className="mt-2 text-[26px] font-bold tabular-nums text-success min-[420px]:text-4xl">
            {formatMoneyEGP(s.collectedToday, locale)}
          </p>
        </Link>
        <Link
          href="/orders?payment=cod_due"
          className="block rounded-2xl border border-border bg-card p-5 transition duration-150 hover:border-accent hover:shadow-lift motion-reduce:transition-none"
        >
          <p className="text-sm font-semibold text-muted-foreground">{t.codOutstanding}</p>
          <p className="mt-2 text-[26px] font-bold tabular-nums text-warn min-[420px]:text-4xl">
            {formatMoneyEGP(s.codOutstanding, locale)}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {numberFmt.format(s.codOrders.length)} {tAll.nav.orders}
          </p>
        </Link>
      </div>

      <section aria-labelledby="cod-heading">
        <h2 id="cod-heading" className="mb-3 text-xl font-bold">
          {t.codList}
        </h2>
        {s.codOrders.length === 0 ? (
          <EmptyState text={t.noCod} href="/orders?payment=cod_due" cta={tAll.nav.orders} />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {s.codOrders.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/orders/${r.id}`}
                  className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-muted/50 motion-reduce:transition-none"
                >
                  <span className="min-w-0 flex-1 truncate font-semibold" title={r.customerName ?? undefined}>
                    {r.customerName ?? tAll.unnamed}
                  </span>
                  {r.phone && (
                    <span dir="ltr" className="shrink-0 text-sm tabular-nums text-muted-foreground">
                      {r.phone}
                    </span>
                  )}
                  <span className="shrink-0 font-bold tabular-nums text-warn">
                    {formatMoneyEGP(r.total, locale)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="prep-heading">
        <h2 id="prep-heading" className="mb-3 text-xl font-bold">
          {t.prepList}
        </h2>
        {s.prepItems.length === 0 ? (
          <EmptyState text={t.noPrep} href="/orders?status=preparing" cta={tAll.nav.orders} />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {s.prepItems.map((item) => (
              <li key={`${item.name}-${item.variant ?? ""}`} className="flex min-h-14 items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 truncate font-medium" title={item.name}>
                  {item.name}
                  {item.variant && <span className="text-muted-foreground"> ({item.variant})</span>}
                </span>
                <span className="shrink-0 tabular-nums font-bold text-accent">
                  ×{numberFmt.format(item.quantity)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="tomorrow-heading">
        <h2 id="tomorrow-heading" className="mb-3 text-xl font-bold">
          {t.tomorrowDeliveries}
        </h2>
        {s.tomorrowDeliveries.length === 0 ? (
          <EmptyState text={t.noTomorrow} href="/orders" cta={tAll.nav.orders} />
        ) : (
          <ul className="flex flex-col gap-2">
            {s.tomorrowDeliveries.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/orders/${r.id}`}
                  className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition duration-150 hover:border-accent hover:shadow-lift motion-reduce:transition-none"
                >
                  <span className="min-w-0 flex-1 truncate font-semibold" title={r.customerName ?? undefined}>
                    {r.customerName ?? tAll.unnamed}
                  </span>
                  <StatusPill status={r.status} label={tAll.statuses[r.status] ?? r.status} />
                  <span className="shrink-0 font-bold tabular-nums">
                    {formatMoneyEGP(r.total, locale)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="top-items-heading">
        <h2 id="top-items-heading" className="mb-3 text-xl font-bold">
          {t.topItems}
        </h2>
        {s.topItems.length === 0 ? (
          <EmptyState text={t.topItemsEmpty} href="/capture" cta={t.firstOrderToday} />
        ) : (
          <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {s.topItems.map(({ name, quantity }, i) => (
              <li key={name} className="flex min-h-14 items-center gap-3 px-4 py-3">
                <span
                  aria-hidden="true"
                  className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums ${
                    i === 0 ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {numberFmt.format(i + 1)}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium" title={name}>
                  {name}
                </span>
                <span
                  aria-hidden="true"
                  className="hidden h-2 w-24 shrink-0 overflow-hidden rounded-full bg-muted sm:block"
                >
                  <span
                    className="block h-full rounded-full bg-accent"
                    style={{ width: `${maxQuantity > 0 ? Math.round((quantity / maxQuantity) * 100) : 0}%` }}
                  />
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  <span className="sr-only">{t.quantitySr}</span>
                  {numberFmt.format(quantity)}×
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="repeat-customers-heading">
        <h2 id="repeat-customers-heading" className="mb-3 text-xl font-bold">
          {t.repeatCustomers}
        </h2>
        {s.repeatCustomers.length === 0 ? (
          <EmptyState text={t.repeatEmpty} href="/orders" cta={t.viewOrders} />
        ) : (
          <ul className="flex flex-col gap-2">
            {s.repeatCustomers.map((c) => {
              const displayName = c.name ?? tAll.unnamed;
              return (
                <li key={c.id}>
                  <Link
                    href={`/customers/${c.id}`}
                    className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition duration-150 hover:border-accent hover:shadow-lift motion-reduce:transition-none"
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-base font-bold text-accent"
                    >
                      {displayName.charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-semibold" title={displayName}>{displayName}</span>
                    {c.phone_e164 && (
                      <span dir="ltr" className="shrink-0 text-sm tabular-nums text-muted-foreground">
                        {c.phone_e164}
                      </span>
                    )}
                    <ForwardIcon className="size-5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

/** Skeleton mirrors the final layout's shape (full state cycle, not a spinner). */
async function SummarySkeleton() {
  const t = getDictionary(await getLocale()).summary;
  return (
    <main aria-busy="true" className="flex w-full flex-col gap-6 px-4 py-6 sm:px-6">
      <p className="sr-only" role="status">
        {t.loading}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-6 motion-reduce:animate-none">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-muted" />
        <div className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2 lg:grid-cols-4">
          <div className="h-32 animate-pulse rounded-2xl bg-muted" />
          <div className="h-32 animate-pulse rounded-2xl bg-muted" />
          <div className="h-32 animate-pulse rounded-2xl bg-muted" />
          <div className="h-32 animate-pulse rounded-2xl bg-muted" />
        </div>
        <div className="flex flex-col gap-3">
          <div className="h-7 w-40 animate-pulse rounded-lg bg-muted" />
          <div className="h-48 animate-pulse rounded-2xl bg-muted" />
        </div>
        <div className="flex flex-col gap-3">
          <div className="h-7 w-36 animate-pulse rounded-lg bg-muted" />
          <div className="h-40 animate-pulse rounded-2xl bg-muted" />
        </div>
      </div>
    </main>
  );
}

export default function SummaryPage() {
  return (
    <Suspense fallback={<SummarySkeleton />}>
      <SummaryPageInner />
    </Suspense>
  );
}
