import { Suspense } from "react";
import Link from "next/link";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { getDailySummary } from "@/lib/summary";
import { formatCairoDate } from "@/lib/dates";
import { getDictionary, getLocale, intlLocale } from "@/lib/i18n";
import { CaptureIcon, ForwardIcon, OrdersIcon } from "@/components/icons";

const primaryCta =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none";
const secondaryCta =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-accent px-6 font-semibold text-accent transition-colors duration-150 hover:bg-muted motion-reduce:transition-none";

function EmptyState({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center">
      <p className="text-muted-foreground">{text}</p>
      <Link
        href={href}
        className="mt-3 inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
      >
        {cta}
      </Link>
    </div>
  );
}

async function SummaryPageInner() {
  const [locale, session] = [await getLocale(), await requireBusinessPage()];
  const t = getDictionary(locale).summary;
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const s = await getDailySummary(session.businessId);
  const maxQuantity = s.topItems[0]?.quantity ?? 0;
  const numberFmt = new Intl.NumberFormat(intlLocale(locale));
  const currencyFmt = new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: 0,
  });
  const now = new Date();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:p-6\">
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
          <Link href="/orders" className={secondaryCta}>
            <OrdersIcon className="size-5" />
            {getDictionary(locale).nav.orders}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <article className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-semibold text-muted-foreground">{t.ordersToday}</p>
          <p className="mt-2 text-[26px] font-bold tabular-nums min-[420px]:text-4xl">{numberFmt.format(s.ordersToday)}</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-semibold text-muted-foreground">{t.revenueToday}</p>
          <p className="mt-2 text-[26px] font-bold tabular-nums min-[420px]:text-4xl">{currencyFmt.format(s.revenueToday)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.revenueFromPre} {numberFmt.format(s.revenueOrdersCount)} {t.revenueFromPost}
          </p>
        </article>
      </div>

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
              const displayName = c.name ?? getDictionary(locale).unnamed;
              return (
                <li key={c.id}>
                  <Link
                    href={`/customers/${c.id}`}
                    className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-base font-bold text-accent"
                    >
                      {displayName.charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{displayName}</span>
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
    <main aria-busy="true" className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:p-6\">
      <p className="sr-only" role="status">
        {t.loading}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-6 motion-reduce:animate-none">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-muted" />
        <div className="grid grid-cols-2 gap-4">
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
