import Link from "next/link";
import type { DashboardData, DailySummary } from "@/lib/data/types";
import type { OrderStatus } from "@/lib/data/schemas";
import { cairoDateKey, formatCairoDate } from "@/lib/dates";
import { formatCount, formatMoneyEGP, intlLocale } from "@/lib/format";
import type { Dictionary, Locale } from "@/lib/i18n";
import {
  CaptureIcon,
  CheckIcon,
  ClockIcon,
  DraftIcon,
  ForwardIcon,
  TruckIcon,
  WalletIcon,
} from "./icons";
import { statusPillCls } from "./StatusPill";
import { buttonCls } from "./ui/button";
import { cn } from "@/lib/utils";

/** `YYYY-MM-DD` → short localized day. The key is already a Cairo calendar
 *  day, so it is formatted as a plain UTC date to avoid a second shift. */
function shortDay(key: string, locale: Locale): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function tomorrowKey(now: Date): string {
  const [y, m, d] = cairoDateKey(now).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** One surface for every brief block: title row (with an optional "open the
 *  full tab" action) over a body. Keeps the dashboard's rhythm consistent. */
function Panel({
  id,
  title,
  action,
  className,
  children,
}: {
  id: string;
  title: string;
  action?: { href: string; label: string };
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn("flex flex-col rounded-2xl border border-border bg-card", className)}
    >
      <div className="flex min-h-14 items-center gap-2 px-4 pt-1 sm:px-5">
        <h2 id={id} className="text-lg font-bold">
          {title}
        </h2>
        {action && (
          <Link
            href={action.href}
            className="ms-auto inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {action.label}
            <ForwardIcon className="size-4" />
          </Link>
        )}
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4 sm:px-5 sm:pb-5">{children}</div>
    </section>
  );
}

function StatCell({
  href,
  label,
  value,
  tone,
}: {
  href: string;
  label: string;
  value: string;
  tone?: "accent" | "success" | "warn";
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-24 flex-col justify-between gap-2 bg-card p-4 transition-colors duration-150 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none"
    >
      <span className="text-sm font-semibold text-muted-foreground">{label}</span>
      <span
        className={cn(
          "text-[clamp(1.05rem,4vw,1.6rem)] font-bold leading-tight tabular-nums",
          tone === "accent" && "text-accent",
          tone === "success" && "text-success",
          tone === "warn" && "text-warn",
        )}
      >
        {value}
      </span>
    </Link>
  );
}

function PipelineChip({
  status,
  label,
  count,
  locale,
}: {
  status: OrderStatus;
  label: string;
  count: number;
  locale: Locale;
}) {
  return (
    <Link
      href={`/orders?status=${status}`}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
        statusPillCls[status],
      )}
    >
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      <span>{label}</span>
      <span className="font-bold tabular-nums">{formatCount(count, locale)}</span>
    </Link>
  );
}

function AttentionRow({
  href,
  tone,
  icon,
  label,
  hint,
  count,
  locale,
}: {
  href: string;
  tone: string;
  icon: React.ReactNode;
  label: string;
  hint: string;
  count: number;
  locale: Locale;
}) {
  return (
    <li>
      <Link
        href={href}
        className="group flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
      >
        <span aria-hidden="true" className={cn("grid size-10 shrink-0 place-items-center rounded-full", tone)}>
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{label}</span>
          <span className="block truncate text-xs text-muted-foreground">{hint}</span>
        </span>
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-sm font-bold tabular-nums">
          {formatCount(count, locale)}
        </span>
        <ForwardIcon className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

/**
 * The Owner's one-page command center: today's numbers, what needs attention,
 * what is next, and a brief performance read. Every block is a summary that
 * links to the tab carrying its full detail; no long lists live here.
 */
export function DashboardView({
  data,
  summary,
  whatsappConnected,
  locale,
  t,
  now = new Date(),
}: {
  data: DashboardData;
  summary: DailySummary;
  whatsappConnected: boolean;
  locale: Locale;
  t: Dictionary;
  now?: Date;
}) {
  const s = summary;
  const tomorrow = tomorrowKey(now);

  const pipeline: Array<{ status: OrderStatus; count: number }> = [
    { status: "new", count: data.pipeline.new },
    { status: "preparing", count: data.pipeline.preparing },
    { status: "shipped", count: data.pipeline.shipped },
  ];
  const pipelineTotal = pipeline.reduce((sum, p) => sum + p.count, 0);

  const stats = [
    {
      href: "/orders?date=today",
      label: t.summary.ordersToday,
      value: formatCount(s.ordersToday, locale),
    },
    {
      href: "/orders?date=today",
      label: t.summary.revenueToday,
      value: formatMoneyEGP(s.revenueToday, locale),
      tone: "accent" as const,
    },
    {
      href: "/orders?payment=paid",
      label: t.summary.collectedToday,
      value: formatMoneyEGP(s.collectedToday, locale),
      tone: "success" as const,
    },
    {
      href: "/orders?payment=cod_due",
      label: t.summary.codOutstanding,
      value: formatMoneyEGP(s.codOutstanding, locale),
      tone: "warn" as const,
    },
  ];

  const attention = [
    {
      key: "drafts",
      href: "/inbox",
      label: t.home.attentionDrafts,
      hint:
        data.attention.find((i) => i.kind === "draft" || i.kind === "awaiting_reply")?.title ||
        t.home.attentionDraftsHint,
      count: data.awaitingConfirmation,
      tone: "bg-accent-soft text-accent",
      icon: <DraftIcon className="size-5" />,
    },
    {
      key: "stuck",
      href: "/orders",
      label: t.home.attentionStuckShort,
      hint: data.attention.find((i) => i.kind === "stuck")?.title || t.home.attentionStuckHint,
      count: data.stuckCount,
      tone: "bg-warn-soft text-warn",
      icon: <ClockIcon className="size-5" />,
    },
    {
      key: "unpaid",
      href: "/orders?payment=unpaid",
      label: t.home.attentionUnpaidShort,
      hint: data.attention.find((i) => i.kind === "unpaid")?.title || t.home.attentionUnpaidHint,
      count: data.unpaidCount,
      tone: "bg-muted text-muted-foreground",
      icon: <WalletIcon className="size-5" />,
    },
  ].filter((row) => row.count > 0);
  const attentionTotal = attention.reduce((sum, row) => sum + row.count, 0);

  const tomorrowTotal = s.tomorrowDeliveries.reduce(
    (sum, row) => sum + Number(row.total ?? 0),
    0,
  );
  const maxTrend = Math.max(1, ...data.trend14.map((d) => d.orders));
  const trendTotal = data.trend14.reduce((sum, d) => sum + d.orders, 0);
  const maxProduct = data.topProducts14[0]?.quantity ?? 0;

  const noActivity = trendTotal === 0 && data.awaitingConfirmation === 0 && pipelineTotal === 0;

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[28px] font-bold sm:text-3xl">{t.home.commandTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">
          <time dateTime={now.toISOString()}>{formatCairoDate(locale, now)}</time>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/products"
          className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none lg:hidden"
        >
          {t.nav.products}
        </Link>
        <Link
          href="/settings"
          className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none lg:hidden"
        >
          {t.nav.settings}
        </Link>
        <Link
          href="/whatsapp"
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
            whatsappConnected
              ? "border-success/30 bg-success/10 text-success"
              : "border-border bg-card text-muted-foreground hover:border-accent",
          )}
        >
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-current" />
          {whatsappConnected ? t.whatsapp.dashboardConnected : t.whatsapp.dashboardNotConnected}
        </Link>
        <Link
          href="/capture"
          className={buttonCls({ variant: "primary", size: "cta" }, "px-5 font-bold shadow-lift")}
        >
          <CaptureIcon className="size-5 shrink-0" />
          {t.home.captureCta}
        </Link>
      </div>
    </div>
  );

  if (noActivity) {
    const steps = [
      { href: "/products", label: t.home.getStartedProducts },
      { href: "/whatsapp", label: t.home.getStartedWhatsapp },
      { href: "/capture", label: t.home.getStartedCapture },
    ];
    return (
      <main className="mx-auto flex w-full max-w-[110rem] flex-col gap-5 px-4 py-6 sm:gap-6 sm:p-6">
        {header}
        <section
          aria-labelledby="getting-started-heading"
          className="rounded-2xl border border-dashed border-border bg-card p-5 sm:p-6"
        >
          <h2 id="getting-started-heading" className="text-xl font-bold">
            {t.home.getStartedTitle}
          </h2>
          <p className="mt-1 text-muted-foreground">{t.home.dashboardSubtitle}</p>
          <ol className="mt-4 grid list-none overflow-hidden rounded-xl border border-border bg-background [&>li+li]:border-t [&>li+li]:border-border sm:grid-cols-3 sm:[&>li+li]:border-s sm:[&>li+li]:border-t-0">
            {steps.map((step, i) => (
              <li key={step.href}>
                <Link
                  href={step.href}
                  className="flex min-h-14 items-center gap-3 px-4 font-semibold transition-colors duration-150 hover:bg-muted/50 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold tabular-nums text-accent"
                  >
                    {formatCount(i + 1, locale)}
                  </span>
                  <span className="min-w-0 flex-1">{step.label}</span>
                  <ForwardIcon className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[110rem] flex-col gap-5 px-4 py-6 sm:gap-6 sm:p-6">
      {header}

      {/* Today's numbers: one ledger surface, each cell opens its filtered list. */}
      <section
        aria-label={t.home.todayNumbersAria}
        className="overflow-hidden rounded-2xl border border-border bg-card"
      >
        <div className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4">
          {stats.map((stat) => (
            <StatCell key={stat.label} {...stat} />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border bg-muted/30 px-4 py-3">
          <h2 className="text-sm font-semibold text-muted-foreground">{t.home.pipelineTitle}</h2>
          <div className="flex flex-wrap gap-1.5">
            {pipeline.map(({ status, count }) => (
              <PipelineChip
                key={status}
                status={status}
                label={t.statuses[status]}
                count={count}
                locale={locale}
              />
            ))}
          </div>
          <Link
            href="/orders"
            className="ms-auto inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-sm font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t.nav.orders}
            <ForwardIcon className="size-4" />
          </Link>
        </div>
      </section>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
        <Panel id="attention-heading" title={t.home.attentionTitle} className="lg:col-span-7">
          {attentionTotal === 0 ? (
            <div className="flex flex-1 items-center gap-3 rounded-xl bg-success-soft px-4 py-4 text-success">
              <CheckIcon className="size-6 shrink-0" />
              <p className="font-semibold">{t.home.attentionEmpty}</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {attention.map((row) => (
                <AttentionRow
                  key={row.key}
                  href={row.href}
                  tone={row.tone}
                  icon={row.icon}
                  label={row.label}
                  hint={row.hint}
                  count={row.count}
                  locale={locale}
                />
              ))}
            </ul>
          )}
        </Panel>

        <Panel id="ops-heading" title={t.home.todayOpsTitle} className="lg:col-span-5">
          <div className="flex flex-col gap-3">
            <Link
              href={`/orders?delivery=${tomorrow}`}
              className="group flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-info-soft text-info"
              >
                <TruckIcon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{t.summary.tomorrowDeliveries}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {formatMoneyEGP(tomorrowTotal, locale)}
                  <span aria-hidden="true"> · </span>
                  <span aria-hidden="true" className="tabular-nums">
                    {formatCount(s.tomorrowDeliveries.length, locale)}
                  </span>
                  <span className="sr-only">
                    {t.home.ordersCountSr}
                    {formatCount(s.tomorrowDeliveries.length, locale)}
                  </span>
                </span>
              </span>
              <ForwardIcon className="size-4 shrink-0 text-muted-foreground" />
            </Link>

            <div className="border-t border-border pt-3">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">{t.summary.prepList}</h3>
                <Link
                  href="/orders?status=preparing"
                  className="ms-auto inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-sm font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {t.home.viewAll}
                  <ForwardIcon className="size-4" />
                </Link>
              </div>
              {s.prepItems.length === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">{t.summary.noPrep}</p>
              ) : (
                <ul className="mt-1 flex flex-col gap-1.5">
                  {s.prepItems.slice(0, 3).map((item) => (
                    <li
                      key={`${item.name}-${item.variant ?? ""}`}
                      className="flex items-center gap-3 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate font-medium" title={item.name}>
                        {item.name}
                        {item.variant && (
                          <span className="text-muted-foreground"> ({item.variant})</span>
                        )}
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-accent">
                        ×{formatCount(item.quantity, locale)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Panel>
      </div>

      <Panel
        id="performance-heading"
        title={t.home.performanceTitle}
        action={{ href: "/summary", label: t.summary.title }}
      >
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr_1fr] lg:gap-8">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-muted-foreground">{t.home.trend14}</h3>
              <p className="text-sm font-bold tabular-nums">
                <span className="sr-only">{t.home.trendTotal}: </span>
                {formatCount(trendTotal, locale)}
              </p>
            </div>
            <div aria-hidden="true" className="mt-3 flex h-24 items-end gap-1">
              {data.trend14.map(({ date, orders }, i) => (
                <span
                  key={date}
                  title={`${shortDay(date, locale)}: ${formatCount(orders, locale)}`}
                  className={cn(
                    "min-w-0 flex-1 rounded-t",
                    i === data.trend14.length - 1 ? "bg-accent" : "bg-accent/50",
                  )}
                  style={{ height: `${Math.max(3, Math.round((orders / maxTrend) * 100))}%` }}
                />
              ))}
            </div>
            <ul className="sr-only">
              {data.trend14.map(({ date, orders }) => (
                <li key={date}>
                  {shortDay(date, locale)}: {formatCount(orders, locale)}
                </li>
              ))}
            </ul>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{data.trend14[0] ? shortDay(data.trend14[0].date, locale) : ""}</span>
              <span>{t.home.todayShort}</span>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-muted-foreground">{t.home.topProducts14}</h3>
            {data.topProducts14.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">{t.home.noDataYet}</p>
            ) : (
              <ol className="mt-3 flex flex-col gap-2.5">
                {data.topProducts14.slice(0, 3).map(({ name, quantity }, i) => (
                  <li key={name} className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="grid size-5 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-bold tabular-nums text-muted-foreground"
                    >
                      {formatCount(i + 1, locale)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium" title={name}>
                        {name}
                      </span>
                      <span
                        aria-hidden="true"
                        className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted"
                      >
                        <span
                          className="block h-full rounded-full bg-accent"
                          style={{
                            width: `${maxProduct > 0 ? Math.round((quantity / maxProduct) * 100) : 0}%`,
                          }}
                        />
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-bold tabular-nums">
                      {formatCount(quantity, locale)}×
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-muted-foreground">
              {t.summary.repeatCustomers}
            </h3>
            {s.repeatCustomers.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">{t.summary.repeatEmpty}</p>
            ) : (
              <ul className="mt-1.5 flex flex-col">
                {s.repeatCustomers.slice(0, 3).map((customer) => {
                  const displayName = customer.name ?? t.unnamed;
                  return (
                    <li key={customer.id}>
                      <Link
                        href={`/customers/${customer.id}`}
                        className="flex min-h-11 items-center gap-2.5 rounded-lg px-1 transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                      >
                        <span
                          aria-hidden="true"
                          className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent"
                        >
                          {displayName.charAt(0)}
                        </span>
                        <span
                          className="min-w-0 flex-1 truncate text-sm font-medium"
                          title={displayName}
                        >
                          {displayName}
                        </span>
                        <ForwardIcon className="size-4 shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </Panel>
    </main>
  );
}
