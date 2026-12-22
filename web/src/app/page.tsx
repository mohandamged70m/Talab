import Link from "next/link";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getSessionSeller } from "@/lib/session";
import { getDashboard, getWhatsAppConnection } from "@/lib/data/queries";
import { whatsappConnectionState } from "@/lib/whatsapp";
import type { DashboardAttentionItem } from "@/lib/data/types";
import { formatDateTime } from "@/lib/dates";
import { formatCount, formatMoneyEGP } from "@/lib/format";
import { getDictionary, getLocale } from "@/lib/i18n";
import {
  CaptureIcon,
  CheckIcon,
  ForwardIcon,
  MissingIcon,
} from "@/components/icons";
import { primaryCtaCls as primaryCta, secondaryCtaCls as secondaryCta } from "@/components/ui";

function LogoMark() {
  return (
    <span
      aria-hidden="true"
      className="grid size-16 place-items-center rounded-2xl bg-accent text-accent-foreground"
    >
      <CheckIcon className="size-9" />
    </span>
  );
}

export default async function Home() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <Suspense
      fallback={
        <main
          aria-busy="true"
          className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-8 sm:p-8"
        >
          <p className="sr-only" role="status">
            {t.loading}
          </p>
          <div aria-hidden="true" className="flex flex-col items-center gap-6 motion-reduce:animate-none">
            <div className="size-16 animate-pulse rounded-2xl bg-muted" />
            <div className="h-10 w-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-14 w-64 max-w-full animate-pulse rounded-full bg-muted" />
          </div>
        </main>
      }
    >
      <HomeInner locale={locale} />
    </Suspense>
  );
}

async function HomeInner({ locale }: { locale: Awaited<ReturnType<typeof getLocale>> }) {
  const t = getDictionary(locale);
  const clerkConfigured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const supabaseConfigured = isSupabaseConfigured();
  const session =
    clerkConfigured && supabaseConfigured ? await getSessionSeller() : null;
  const needsSetup = session != null && !session.ok && session.error === "no_seller";

  if (needsSetup) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-2xl flex-col items-center justify-center gap-6 p-8 text-center lg:min-h-[calc(100dvh-var(--topbar-height))]">
        <LogoMark />
        <div>
          <h1 className="text-4xl font-bold">{t.brand}</h1>
          <p className="mt-3 max-w-md text-lg leading-8 text-muted-foreground">{t.home.tagline}</p>
        </div>
        <Link href="/setup" className={`${primaryCta} w-full max-w-md sm:w-auto`}>
          {t.home.setupCta}
        </Link>
        <p className="text-sm text-muted-foreground">{t.home.setupHint}</p>
      </main>
    );
  }

  if (clerkConfigured && supabaseConfigured && session?.ok) {
    const [data, whatsapp] = await Promise.all([
      getDashboard(session.sellerId),
      getWhatsAppConnection(session.sellerId),
    ]);
    const whatsappConnected = whatsappConnectionState(whatsapp) === "connected";
    const attentionLabel: Record<DashboardAttentionItem["kind"], string> = {
      draft: t.home.attentionDraft,
      stuck: t.home.attentionStuck,
      unpaid: t.home.attentionUnpaid,
      awaiting_reply: t.home.attentionAwaitingReply,
    };
    const kpis = [
      { label: t.home.kpiNewToday, value: formatCount(data.newToday, locale), href: "/orders?date=today&status=new" },
      { label: t.home.kpiAwaiting, value: formatCount(data.awaitingConfirmation, locale), href: "/inbox" },
      { label: t.home.kpiOut, value: formatCount(data.outForDelivery, locale), href: "/orders?status=shipped" },
      { label: t.home.kpiCollected, value: formatMoneyEGP(data.collectedToday, locale), href: "/orders?payment=paid" },
      { label: t.home.kpiCod, value: formatMoneyEGP(data.codOutstanding, locale), href: "/orders?payment=cod_due" },
    ];
    const maxTrend = Math.max(1, ...data.trend14.map((d) => d.orders));
    const maxProduct = data.topProducts14[0]?.quantity ?? 0;

    return (
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[28px] font-bold sm:text-3xl">{t.home.commandTitle}</h1>
            <p className="mt-1 text-muted-foreground">{t.home.dashboardSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/products"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm font-semibold text-muted-foreground transition-colors duration-150 hover:border-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              {t.nav.products}
            </Link>
            <Link
              href="/settings"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm font-semibold text-muted-foreground transition-colors duration-150 hover:border-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              {t.nav.settings}
            </Link>
            <Link
              href="/whatsapp"
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors duration-150 hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                whatsappConnected
                  ? "border-success/30 bg-success/10 text-success"
                  : "border-border bg-card text-muted-foreground"
              }`}
            >
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-current" />
              {whatsappConnected ? t.whatsapp.dashboardConnected : t.whatsapp.dashboardNotConnected}
            </Link>
            <Link
              href="/capture"
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-5 font-bold text-accent-foreground shadow-lift transition-all duration-150 hover:bg-accent-hover active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              <CaptureIcon className="size-5 shrink-0" />
              {t.home.captureCta}
            </Link>
          </div>
        </div>

        {/* Today's key numbers — each tile links to the filtered list behind it. */}
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5" aria-label={t.home.commandTitle}>
          {kpis.map(({ label, value, href }) => (
            <li key={label}>
              <Link
                href={href}
                className="flex min-h-24 flex-col justify-between gap-2 rounded-2xl border border-border bg-card p-4 transition-all duration-150 hover:border-accent hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <span className="text-sm font-semibold text-muted-foreground">{label}</span>
                <span className="text-2xl font-bold tabular-nums text-accent">{value}</span>
              </Link>
            </li>
          ))}
        </ul>

        {data.trend14.every((d) => d.orders === 0) && data.awaitingConfirmation === 0 && (
          <section
            aria-labelledby="getting-started-heading"
            className="rounded-2xl border border-dashed border-border bg-card p-4"
          >
            <h2 id="getting-started-heading" className="text-lg font-bold">
              {t.home.getStartedTitle}
            </h2>
            <ol className="mt-2 flex list-decimal flex-col gap-2 ps-5 text-sm">
              <li>
                <Link href="/products" className="font-semibold text-accent underline-offset-4 hover:underline">
                  {t.home.getStartedProducts}
                </Link>
              </li>
              <li>
                <Link href="/whatsapp" className="font-semibold text-accent underline-offset-4 hover:underline">
                  {t.home.getStartedWhatsapp}
                </Link>
              </li>
              <li>
                <Link href="/capture" className="font-semibold text-accent underline-offset-4 hover:underline">
                  {t.home.getStartedCapture}
                </Link>
              </li>
            </ol>
          </section>
        )}

        <section aria-labelledby="attention-heading" className="flex flex-col gap-3">
          <h2 id="attention-heading" className="text-xl font-bold">
            {t.home.attentionTitle}
          </h2>
          {data.attention.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border bg-card px-5 py-6 text-muted-foreground">
              {t.home.attentionEmpty}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {data.attention.map((item, i) => {
                const detail =
                  item.kind === "stuck" || item.kind === "unpaid"
                    ? t.statuses[item.detail as keyof typeof t.statuses]
                    : t.inbox.sources[item.detail] ?? item.detail;
                return (
                  <li key={`${item.kind}-${item.orderId ?? item.captureId ?? i}`}>
                    <Link
                      href={item.href}
                      className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-all duration-150 hover:border-accent hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {item.title || attentionLabel[item.kind]}
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {attentionLabel[item.kind]}
                          {detail ? ` — ${detail}` : ""} ·{" "}
                          <span className="tabular-nums">{formatDateTime(item.at, locale)}</span>
                        </span>
                      </span>
                      <ForwardIcon className="size-5 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="trend-heading" className="rounded-2xl border border-border bg-card p-4">
            <h2 id="trend-heading" className="font-bold">
              {t.home.trend14}
            </h2>
            {data.trend14.every((d) => d.orders === 0) ? (
              <p className="mt-3 text-sm text-muted-foreground">{t.home.noDataYet}</p>
            ) : (
              <>
                <div aria-hidden="true" className="mt-4 flex h-36 items-end gap-1.5">
                  {data.trend14.map(({ date, orders }, i) => (
                    <span
                      key={date}
                      className={`min-w-0 flex-1 rounded-t-md ${
                        i === data.trend14.length - 1 ? "bg-accent" : "bg-accent/55"
                      }`}
                      style={{ height: `${Math.max(4, Math.round((orders / maxTrend) * 100))}%` }}
                    />
                  ))}
                </div>
                <ul className="sr-only">
                  {data.trend14.map(({ date, orders }) => (
                    <li key={date}>
                      {date}: {formatCount(orders, locale)}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 flex items-center justify-between text-xs tabular-nums text-muted-foreground">
                  <span>{data.trend14[0]?.date}</span>
                  <span>
                    {t.home.kpiNewToday}: {formatCount(data.trend14[data.trend14.length - 1]?.orders ?? 0, locale)}
                  </span>
                </p>
              </>
            )}
          </section>

          <section aria-labelledby="top-products-heading" className="rounded-2xl border border-border bg-card p-4">
            <h2 id="top-products-heading" className="font-bold">
              {t.home.topProducts14}
            </h2>
            {data.topProducts14.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">{t.home.noDataYet}</p>
            ) : (
              <ol className="mt-3 flex flex-col gap-2.5">
                {data.topProducts14.map(({ name, quantity }) => (
                  <li key={name} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 truncate font-medium" title={name}>
                      {name}
                    </span>
                    <span aria-hidden="true" className="hidden h-2 w-24 shrink-0 overflow-hidden rounded-full bg-muted sm:block">
                      <span
                        className="block h-full rounded-full bg-accent"
                        style={{ width: `${maxProduct > 0 ? Math.round((quantity / maxProduct) * 100) : 0}%` }}
                      />
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {formatCount(quantity, locale)}×
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </main>
    );
  }

  const setupRows = [
    { label: t.home.clerkLabel, configured: clerkConfigured },
    { label: t.home.supabaseLabel, configured: supabaseConfigured },
  ];

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-2xl flex-col items-center justify-center gap-8 p-8 text-center lg:min-h-[calc(100dvh-var(--topbar-height))]">
      <div className="flex flex-col items-center gap-5">
        <LogoMark />
        <div>
          <h1 className="text-4xl font-bold sm:text-5xl">{t.brand}</h1>
          <p className="mt-4 max-w-md text-lg leading-8 text-muted-foreground">{t.home.tagline}</p>
        </div>
      </div>

      <nav aria-label={t.home.accountNavAria} className="flex w-full max-w-md flex-col gap-3 sm:flex-row sm:justify-center">
        <Link href="/sign-in" className={`${primaryCta} flex-1`}>
          {t.nav.signIn}
        </Link>
        <Link href="/sign-up" className={`${secondaryCta} flex-1`}>
          {t.nav.signUp}
        </Link>
      </nav>

      {!(clerkConfigured && supabaseConfigured) && (
        <section
          aria-labelledby="setup-status-heading"
          className="w-full max-w-md rounded-2xl border border-border bg-card p-4 text-start text-sm leading-7"
        >
          <h2 id="setup-status-heading" className="mb-2 font-semibold">
            {t.home.setupStatusHeading}
          </h2>
          {setupRows.map(({ label, configured }) => (
            <p key={label} className="flex items-center gap-2">
              <span className="text-muted-foreground">{label}:</span>
              {configured ? (
                <>
                  <CheckIcon className="size-4 shrink-0 text-accent" />
                  <span>{t.home.configured}</span>
                </>
              ) : (
                <>
                  <MissingIcon className="size-4 shrink-0 text-muted-foreground" />
                  <span>{t.home.notConfigured}</span>
                </>
              )}
            </p>
          ))}
          <p className="mt-2 text-muted-foreground">
            {t.home.setupStatusNotePre} <code dir="ltr" translate="no">web/.env.local</code>{" "}
            {t.home.setupStatusNoteMid} <code dir="ltr" translate="no">web/.env.example</code>
            {t.home.setupStatusNotePost}
          </p>
        </section>
      )}
    </main>
  );
}
