import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { ClerkProvider, Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import SwRegister from "@/components/SwRegister";
import BottomNav from "@/components/BottomNav";
import SidebarNav from "@/components/SidebarNav";
import LanguageToggle from "@/components/LanguageToggle";
import ThemeToggle from "@/components/theme-toggle";
import AppProviders from "@/components/providers";
import AppErrorBoundary from "@/components/error-boundary";
import { CommandPaletteTrigger } from "@/components/command-palette";
import { CheckIcon } from "@/components/icons";
import { BRAND_DARK_BACKGROUND, BRAND_TEAL } from "@/lib/brand";
import { dirOf, getDictionary, getLocale } from "@/lib/i18n";
import { PREPAINT_PREFERENCES_SCRIPT } from "@/lib/preferences";
import "./globals.css";

const arabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

function siteUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || "https://talab.app";
  try {
    return new URL(raw);
  } catch {
    return new URL("https://talab.app");
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const title = locale === "ar" ? "طلب | Talab" : "Talab | طلب";
  const ogLocale = locale === "ar" ? "ar_EG" : "en_US";
  const ogImage = {
    url: "/icon-512.png",
    width: 512,
    height: 512,
    alt: locale === "ar" ? "طلب — Talab" : "Talab — طلب",
  };
  return {
    metadataBase: siteUrl(),
    applicationName: "Talab",
    title: { default: title, template: "%s · Talab" },
    description: t.meta.description,
    manifest: "/manifest.webmanifest",
    icons: { apple: "/apple-touch-icon.png", icon: "/icon-192.png" },
    appleWebApp: {
      capable: true,
      title: locale === "ar" ? "طلب" : "Talab",
      statusBarStyle: "default",
    },
    openGraph: {
      type: "website",
      siteName: "Talab",
      locale: ogLocale,
      alternateLocale: locale === "ar" ? ["en_US"] : ["ar_EG"],
      title,
      description: t.meta.description,
      images: [ogImage],
    },
    twitter: {
      card: "summary",
      title,
      description: t.meta.description,
      images: ["/icon-512.png"],
    },
  };
}

// Root layout reads the locale cookie to render <html lang/dir> correctly
// on first paint, which cannot be prerendered into a static shell.
// Re-evaluated 2026-12: with cacheComponents, uncached layout data can stream
// behind its own Suspense boundary, but lang/dir live on <html> itself and
// cannot sit inside one, so this stays false until locale moves out of the
// layout's render path.
export const instant = false;

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: BRAND_TEAL },
    { media: "(prefers-color-scheme: dark)", color: BRAND_DARK_BACKGROUND },
  ],
  colorScheme: "light dark",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const locale = await getLocale();
  const dir = dirOf(locale);
  const t = getDictionary(locale);

  const brandLink = (
    <Link
      href="/"
      className="flex min-h-11 items-center gap-2 rounded-full py-1 pe-2 ps-1 font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={t.nav.homeAria}
    >
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground shadow-sm"
      >
        <CheckIcon className="size-5" />
      </span>
      <span data-sidebar-hide className="flex items-baseline gap-1.5">
        <span lang="ar" translate="no" className="text-xl font-bold leading-none">
          طلب
        </span>
        <span translate="no" className="hidden text-xs font-semibold text-muted-foreground sm:inline">
          Talab
        </span>
      </span>
    </Link>
  );

  const languageToggle = (
    <LanguageToggle locale={locale} ariaLabel={t.nav.languageToggleAria} />
  );

  // Clerk's buttons render classless, so chrome (pill shape) is applied by
  // the wrappers below via direct-child selectors. UserButton keeps its own
  // avatar chrome because it is not a direct button.
  const clerkBtnCls =
    "flex items-center gap-2 [&>button]:inline-flex [&>button]:min-h-11 [&>button]:shrink-0 [&>button]:cursor-pointer [&>button]:items-center [&>button]:justify-center [&>button]:whitespace-nowrap [&>button]:rounded-full [&>button]:border [&>button]:border-border [&>button]:bg-card [&>button]:px-3.5 [&>button]:text-sm [&>button]:font-semibold [&>button]:text-foreground [&>button]:transition-colors [&>button]:duration-150 [&>button:hover]:border-accent [&>button:hover]:text-accent";
  const clerkButtons = clerkKey ? (
    <Suspense fallback={null}>
      <Show when="signed-out">
        <SignInButton>{t.nav.signIn}</SignInButton>
        <span className="hidden min-[480px]:contents">
          <SignUpButton>{t.nav.signUp}</SignUpButton>
        </span>
      </Show>
      <Show when="signed-in">
        <UserButton />
      </Show>
    </Suspense>
  ) : null;

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${arabic.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Applies saved theme/sidebar state before first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: PREPAINT_PREFERENCES_SCRIPT }} />
      </head>
      {/* suppressHydrationWarning: browser extensions (e.g. Grammarly) inject data-* attributes on <body> before hydration */}
      <body className="flex min-h-dvh flex-col" suppressHydrationWarning>
        {clerkKey ? (
          <ClerkProvider publishableKey={clerkKey}>
            <Shell
              locale={locale}
              dir={dir}
              t={t}
              brandLink={brandLink}
              languageToggle={languageToggle}
              clerkBtnCls={clerkBtnCls}
              clerkButtons={clerkButtons}
            >
              {children}
            </Shell>
          </ClerkProvider>
        ) : (
          <Shell
            locale={locale}
            dir={dir}
            t={t}
            brandLink={brandLink}
            languageToggle={languageToggle}
            clerkBtnCls={clerkBtnCls}
            clerkButtons={clerkButtons}
          >
            {children}
          </Shell>
        )}
      </body>
    </html>
  );
}

function Shell({
  children,
  locale,
  dir,
  t,
  brandLink,
  languageToggle,
  clerkBtnCls,
  clerkButtons,
}: {
  children: React.ReactNode;
  locale: Awaited<ReturnType<typeof getLocale>>;
  dir: "rtl" | "ltr";
  t: ReturnType<typeof getDictionary>;
  brandLink: React.ReactNode;
  languageToggle: React.ReactNode;
  clerkBtnCls: string;
  clerkButtons: React.ReactNode;
}) {
  return (
    <AppProviders dir={dir} locale={locale} shell={t.shell} nav={t.nav} notifications={t.notifications}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:font-semibold focus:text-accent-foreground"
      >
        {t.nav.skipToContent}
      </a>

      {/* Desktop sidebar (lg+), collapsible to an icon rail. Logical
          start/border-e keep it on the inline-start edge in RTL and LTR. */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[var(--sidebar-width)] flex-col border-e border-border bg-muted/60 transition-[width] duration-200 motion-reduce:transition-none lg:flex">
        <div
          data-sidebar-brand
          className="flex min-h-[var(--topbar-height)] items-center px-4"
        >
          {brandLink}
        </div>
        <SidebarNav
          t={t.nav}
          shell={t.shell}
          mainNavAria={t.nav.mainNavAria}
          whatsappLabel={t.whatsapp.navLabel}
        />
      </aside>

      {/* Mobile top bar (below lg): brand + quick palette/theme/account.
          Primary navigation is the floating dock at the bottom. */}
      <header className="sticky top-0 z-40 border-b border-border bg-card [padding-top:env(safe-area-inset-top)] lg:hidden">
        <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center gap-2 px-4 py-1">
          {brandLink}
          <div className="ms-auto flex items-center gap-2">
            <CommandPaletteTrigger labels={t.shell} variant="icon" />
            <ThemeToggle labels={t.shell} dir={dir} />
            <span className="hidden sm:inline-flex">{languageToggle}</span>
            <span className={clerkBtnCls}>{clerkButtons}</span>
          </div>
        </div>
      </header>

      {/* Content column clears the sidebar on lg and the floating dock on mobile. */}
      <div className="flex min-h-0 flex-1 flex-col transition-[padding] duration-200 motion-reduce:transition-none lg:ps-[var(--sidebar-width)]">
        {/* Desktop utility bar: command palette, language, theme, account. */}
        <header className="sticky top-0 z-30 hidden h-[var(--topbar-height)] shrink-0 items-center gap-3 border-b border-border bg-background px-6 lg:flex">
          <CommandPaletteTrigger labels={t.shell} variant="bar" />
          <div className="ms-auto flex items-center gap-2">
            {languageToggle}
            <ThemeToggle labels={t.shell} dir={dir} />
            <span aria-hidden="true" className="mx-1 h-6 w-px bg-border" />
            <span className={clerkBtnCls}>{clerkButtons}</span>
          </div>
        </header>

        <div
          id="main-content"
          tabIndex={-1}
          className="flex min-h-0 flex-1 flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] focus:outline-none lg:pb-0"
        >
          <AppErrorBoundary labels={t.shell}>{children}</AppErrorBoundary>
        </div>
      </div>

      <BottomNav
        t={t.bottomNav}
        mainNavAria={t.nav.mainNavAria}
        captureLabel={t.nav.capture}
      />
      <SwRegister />
    </AppProviders>
  );
}
