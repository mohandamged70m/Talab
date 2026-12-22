import Link from "next/link";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getSessionSeller } from "@/lib/session";
import { getDailySummary, getDashboard, getWhatsAppConnection } from "@/lib/data/queries";
import { whatsappConnectionState } from "@/lib/whatsapp";
import { getDictionary, getLocale } from "@/lib/i18n";
import { CheckIcon, MissingIcon } from "@/components/icons";
import { DashboardView } from "@/components/dashboard-view";
import { primaryCtaCls as primaryCta, secondaryCtaCls as secondaryCta } from "@/components/ui/button";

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
          className="mx-auto flex w-full max-w-[110rem] flex-col gap-5 px-4 py-6 sm:gap-6 sm:p-6"
        >
          <p className="sr-only" role="status">
            {t.loading}
          </p>
          <div aria-hidden="true" className="flex flex-col gap-5 motion-reduce:animate-none sm:gap-6">
            <div className="flex items-end justify-between gap-3">
              <div className="flex flex-col gap-2">
                <div className="h-9 w-40 animate-pulse rounded-lg bg-muted" />
                <div className="h-4 w-28 animate-pulse rounded bg-muted" />
              </div>
              <div className="h-12 w-36 animate-pulse rounded-full bg-muted" />
            </div>
            <div className="h-36 animate-pulse rounded-2xl bg-muted" />
            <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
              <div className="h-64 animate-pulse rounded-2xl bg-muted lg:col-span-7" />
              <div className="h-64 animate-pulse rounded-2xl bg-muted lg:col-span-5" />
            </div>
            <div className="h-64 animate-pulse rounded-2xl bg-muted" />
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
    const [data, summary, whatsapp] = await Promise.all([
      getDashboard(session.sellerId),
      getDailySummary(session.sellerId),
      getWhatsAppConnection(session.sellerId),
    ]);
    return (
      <DashboardView
        data={data}
        summary={summary}
        whatsappConnected={whatsappConnectionState(whatsapp) === "connected"}
        locale={locale}
        t={t}
      />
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
