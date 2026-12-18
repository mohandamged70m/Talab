import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Noto_Kufi_Arabic } from "next/font/google";
import { ClerkProvider, Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import SwRegister from "@/components/SwRegister";
import BottomNav from "@/components/BottomNav";
import SidebarNav from "@/components/SidebarNav";
import LanguageToggle from "@/components/LanguageToggle";
import { CheckIcon } from "@/components/icons";
import { BRAND_TEAL } from "@/lib/brand";
import { dirOf, getDictionary, getLocale } from "@/lib/i18n";
import "./globals.css";

const arabic = Noto_Kufi_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic", "latin"],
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
export const instant = false;

export const viewport: Viewport = {
  themeColor: BRAND_TEAL,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const locale = await getLocale();
  const t = getDictionary(locale);
  const brandLink = (
    <Link
      href="/"
      className="flex min-h-11 items-center gap-2 rounded-full py-1 pe-3 ps-1 font-bold"
      aria-label={t.nav.homeAria}
    >
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"
      >
        <CheckIcon className="size-5" />
      </span>
      <span lang="ar" translate="no" className="text-xl leading-none">
        طلب
      </span>
      <span translate="no" className="hidden text-xs font-semibold text-muted-foreground sm:inline">
        Talab
      </span>
    </Link>
  );
  const languageToggle = (
    <LanguageToggle locale={locale} ariaLabel={t.nav.languageToggleAria} />
  );
  // Clerk's buttons render classless, so chrome (pill shape, full-width
  // in the sidebar) is applied by the wrappers below via [&>button].
  const clerkButtons = clerkKey ? (
    <Suspense>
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
  const content = (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:font-semibold focus:text-accent-foreground"
      >
        {t.nav.skipToContent}
      </a>
      {/* Desktop sidebar (lg+): ChatGPT-shell pattern — brand, then
          "new capture" + sections, account controls pinned at the foot.
          Logical `start`/`border-e` keep it on the correct side in RTL. */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-68 flex-col border-e border-border bg-muted/60 lg:flex">
        <div className="px-4 pt-4 pb-2">{brandLink}</div>
        <SidebarNav t={t.nav} mainNavAria={t.nav.mainNavAria} />
        <div className="mt-auto flex flex-col gap-2 border-t border-border bg-card/60 p-4">
          <span className="self-start">{languageToggle}</span>
          <span className="flex flex-col gap-2 [&_button]:flex [&_button]:min-h-11 [&_button]:w-full [&_button]:items-center [&_button]:justify-center [&_button]:whitespace-nowrap [&_button]:rounded-full [&_button]:border [&_button]:border-border [&_button]:font-semibold [&_button:hover]:border-accent [&_button:hover]:text-accent">
            {clerkButtons}
          </span>
        </div>
      </aside>
      {/* Mobile top bar (below lg): brand + account only — primary
          navigation lives in the floating dock at the bottom. */}
      <header className="sticky top-0 z-40 border-b border-border bg-card [padding-top:env(safe-area-inset-top)] lg:hidden">
        <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center gap-x-3 px-4 py-1">
          {brandLink}
          <div className="ms-auto flex items-center gap-2 [&>button]:flex [&>button]:min-h-11 [&>button]:shrink-0 [&>button]:items-center [&>button]:whitespace-nowrap">
            {languageToggle}
            {clerkButtons}
          </div>
          <SwRegister />
        </div>
      </header>
      {/* Content column clears the sidebar on lg (logical ps = right in
          RTL, left in LTR) and the floating dock on mobile. */}
      <div className="flex min-h-0 flex-1 flex-col lg:ps-68">
        {/* focus:outline-none: skip-link target only, not a tab stop.
            Bottom padding matches the floating dock + the capture
            composer's sticky inset so the column can fill the viewport.
            min-h-0 lets viewport-height pages (capture chat) constrain
            themselves while ordinary pages still scroll if they overflow. */}
        <div
          id="main-content"
          tabIndex={-1}
          className="flex min-h-0 flex-1 flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] focus:outline-none lg:pb-0"
        >
          {children}
        </div>
      </div>
      <BottomNav t={t.bottomNav} mainNavAria={t.nav.mainNavAria} />
    </>
  );
  return (
    <html lang={locale} dir={dirOf(locale)} className={`${arabic.variable} h-full antialiased`}>
      {/* suppressHydrationWarning: browser extensions (e.g. Grammarly) inject data-* attributes on <body> before hydration */}
      <body className="min-h-dvh flex flex-col" suppressHydrationWarning>
        {clerkKey ? (
          <ClerkProvider publishableKey={clerkKey}>{content}</ClerkProvider>
        ) : (
          content
        )}
      </body>
    </html>
  );
}
