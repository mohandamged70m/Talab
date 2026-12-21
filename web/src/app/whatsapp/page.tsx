import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { AutoRefresh } from "@/components/auto-refresh";
import PageSkeleton from "@/components/PageSkeleton";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { getWhatsAppConnection } from "@/lib/data/queries";
import { formatDateTime } from "@/lib/dates";
import { getDictionary, getLocale } from "@/lib/i18n";
import {
  whatsappConnectionState,
  whatsappQrCode,
  type WhatsAppConnectionState,
} from "@/lib/whatsapp";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.whatsapp.title };
}

/** One tone per effective state: green = live, amber = needs a human,
 *  red = must re-link, grey = never linked. */
const STATE_CLS: Record<WhatsAppConnectionState, string> = {
  connected: "border-success/30 bg-success/10 text-success",
  stale: "border-warn/30 bg-warn-soft text-warn",
  qr_pending: "border-warn/30 bg-warn-soft text-warn",
  disconnected: "border-warn/30 bg-warn-soft text-warn",
  not_linked: "border-border bg-muted text-muted-foreground",
  logged_out: "border-danger/30 bg-danger-soft text-danger",
};

async function WhatsAppPageInner() {
  const [locale, session] = [await getLocale(), await requireSellerPage()];
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const w = getDictionary(locale).whatsapp;
  const connection = await getWhatsAppConnection(session.sellerId);
  const state = whatsappConnectionState(connection);
  const qr = whatsappQrCode(connection);
  const qrSvg = qr
    ? await QRCode.toString(qr, { type: "svg", margin: 1, errorCorrectionLevel: "M" })
    : null;
  const stateLabel: Record<WhatsAppConnectionState, string> = {
    not_linked: w.statusNotLinked,
    connected: w.statusConnected,
    stale: w.statusStale,
    qr_pending: w.statusQrPending,
    disconnected: w.statusDisconnected,
    logged_out: w.statusLoggedOut,
  };
  const hint =
    state === "stale"
      ? w.hintStale
      : state === "qr_pending"
        ? w.hintQrPending
        : state === "logged_out"
          ? w.hintLoggedOut
          : null;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-[28px] font-bold sm:text-3xl">{w.title}</h1>
        <p className="mt-1 text-muted-foreground">{w.subtitle}</p>
      </div>

      <section
        aria-labelledby="wa-status-heading"
        className="rounded-2xl border border-border bg-card p-5"
      >
        <h2 id="wa-status-heading" className="sr-only">
          {w.title}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-bold ${STATE_CLS[state]}`}
          >
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-current" />
            {stateLabel[state]}
          </span>
          {connection?.phone_e164 && (
            <span dir="ltr" className="font-semibold tabular-nums">
              {connection.phone_e164}
            </span>
          )}
        </div>

        <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 border-b border-border py-1.5 sm:border-0">
            <dt className="text-muted-foreground">{w.lastSeen}</dt>
            <dd className="tabular-nums">
              {connection?.last_seen_at ? formatDateTime(connection.last_seen_at, locale) : w.never}
            </dd>
          </div>
          {state === "connected" && (
            <div className="flex items-center justify-between gap-3 border-b border-border py-1.5 sm:border-0">
              <dt className="text-muted-foreground">{w.connectedSince}</dt>
              <dd className="tabular-nums">
                {connection?.connected_at ? formatDateTime(connection.connected_at, locale) : w.never}
              </dd>
            </div>
          )}
        </dl>

        {hint && (
          <p className="mt-4 rounded-xl border border-border bg-muted/60 p-3 text-sm leading-6">
            {hint}
          </p>
        )}
      </section>

      {qrSvg && (
        <section
          aria-labelledby="wa-qr-heading"
          className="flex flex-col items-center gap-3 rounded-2xl border border-warn/30 bg-warn-soft p-5 text-center"
        >
          <h2 id="wa-qr-heading" className="font-bold">
            {w.qrTitle}
          </h2>
          <div
            role="img"
            aria-label={w.qrAlt}
            className="rounded-2xl bg-white p-4 [&_svg]:size-52 sm:[&_svg]:size-60"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
          <p className="max-w-md text-sm leading-6">{w.qrHint}</p>
          <AutoRefresh />
        </section>
      )}

      <section
        aria-labelledby="wa-howto-heading"
        className="rounded-2xl border border-border bg-card p-5"
      >
        <h2 id="wa-howto-heading" className="font-bold">
          {w.howToTitle}
        </h2>
        <ol className="mt-3 flex list-decimal flex-col gap-2.5 ps-5 leading-7">
          {w.howToSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <p className="text-muted-foreground">
        {w.inboxHint}{" "}
        <Link href="/inbox" className="font-semibold text-accent underline underline-offset-4">
          {w.inboxCta}
        </Link>
      </p>
    </main>
  );
}

export default function WhatsAppPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <WhatsAppPageInner />
    </Suspense>
  );
}
