import Link from "next/link";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getSessionBusiness } from "@/lib/session";
import { getDictionary, getLocale } from "@/lib/i18n";
import {
  CaptureIcon,
  CheckIcon,
  CustomersIcon,
  DraftIcon,
  ForwardIcon,
  MissingIcon,
  OrdersIcon,
  SummaryIcon,
} from "@/components/icons";

const primaryCta =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-8 text-lg font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none";
const secondaryCta =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-accent px-8 text-lg font-semibold text-accent transition-colors duration-150 hover:bg-muted motion-reduce:transition-none";

function LogoMark() {
  return (
    <span
      aria-hidden="true"
      className="grid size-16 place-items-center rounded-2xl bg-accent text-accent-foreground"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-9"
      >
        <path d="M4.5 12.5 10 18 19.5 6.5" />
      </svg>
    </span>
  );
}

export default async function Home() {
  const t = getDictionary(await getLocale());
  return (
    <Suspense
      fallback={
        <main
          aria-busy="true"
          className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-8 sm:p-8\"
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
      <HomeInner />
    </Suspense>
  );
}

async function HomeInner() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const clerkConfigured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const supabaseConfigured = isSupabaseConfigured();
  // Signed-in state decides the primary CTA: capture (ready), setup (new
  // user), or sign-in — never send a signed-out visitor into a dead end.
  const session =
    clerkConfigured && supabaseConfigured ? await getSessionBusiness() : null;
  const needsSetup = session != null && !session.ok && session.error === "no_business";
  const signedOut = session == null || (session.ok === false && session.error === "unauthorized");

  const dashboardLinks = [
    { href: "/orders", Icon: OrdersIcon, ...t.home.cards.orders },
    { href: "/inbox", Icon: DraftIcon, ...t.home.cards.drafts },
    { href: "/customers", Icon: CustomersIcon, ...t.home.cards.customers },
    { href: "/summary", Icon: SummaryIcon, ...t.home.cards.summary },
  ];

  if (needsSetup) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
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

  if (clerkConfigured && supabaseConfigured && !signedOut) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:p-6\">
        <div>
          <h1 className="text-[28px] font-bold sm:text-3xl">{t.brand}</h1>
          <p className="mt-1 text-muted-foreground">{t.home.dashboardSubtitle}</p>
        </div>

        <Link
          href="/capture"
          className="flex min-h-16 items-center gap-3 rounded-2xl bg-accent p-5 text-accent-foreground transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
        >
          <CaptureIcon className="size-7 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold">{t.home.captureCta}</span>
            <span className="block text-sm opacity-90">{t.home.captureHint}</span>
          </span>
          <ForwardIcon className="size-6 shrink-0" />
        </Link>

        <nav aria-label={t.home.sectionsAria} className="grid grid-cols-2 gap-3">
          {dashboardLinks.map(({ href, Icon, label, hint }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-24 flex-col gap-2 rounded-2xl border border-border bg-card p-4 transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
            >
              <span
                aria-hidden="true"
                className="grid size-10 place-items-center rounded-full bg-muted text-accent"
              >
                <Icon className="size-6" />
              </span>
              <span className="font-bold">{label}</span>
              <span className="text-sm leading-6 text-muted-foreground">{hint}</span>
            </Link>
          ))}
        </nav>
      </main>
    );
  }

  const setupRows = [
    { label: t.home.clerkLabel, configured: clerkConfigured },
    { label: t.home.supabaseLabel, configured: supabaseConfigured },
  ];

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-8 p-8 text-center">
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
