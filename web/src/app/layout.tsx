import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Noto_Kufi_Arabic } from "next/font/google";
import { ClerkProvider, Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import SwRegister from "@/components/SwRegister";
import BottomNav from "@/components/BottomNav";
import LanguageToggle from "@/components/LanguageToggle";
import { dirOf, getDictionary, getLocale } from "@/lib/i18n";
import "./globals.css";

const arabic = Noto_Kufi_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic", "latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return {
    title: locale === "ar" ? "طلب | Talab" : "Talab | طلب",
    description: t.meta.description,
    icons: { apple: "/apple-touch-icon.png", icon: "/icon-192.png" },
  };
}

// Root layout reads the locale cookie to render <html lang/dir> correctly
// on first paint, which cannot be prerendered into a static shell.
export const instant = false;

export const viewport: Viewport = {
  themeColor: "#0f766e",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const locale = await getLocale();
  const t = getDictionary(locale);
  const navLinks = [
    { href: "/capture", label: t.nav.capture },
    { href: "/inbox", label: t.nav.drafts },
    { href: "/orders", label: t.nav.orders },
    { href: "/customers", label: t.nav.customers },
    { href: "/summary", label: t.nav.summary },
  ];
  const content = (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:font-semibold focus:text-accent-foreground"
      >
        {t.nav.skipToContent}
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-card [padding-top:env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-16 w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-1">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-2 rounded-full py-1 pe-3 ps-1 font-bold"
            aria-label={t.nav.homeAria}
          >
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-5"
              >
                <path d="M4.5 12.5 10 18 19.5 6.5" />
              </svg>
            </span>
            <span lang="ar" translate="no" className="text-xl leading-none">
              طلب
            </span>
            <span translate="no" className="hidden text-xs font-semibold text-muted-foreground sm:inline">
              Talab
            </span>
          </Link>
          <nav aria-label={t.nav.mainNavAria} className="hidden items-center gap-1 lg:flex">
            {navLinks.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="inline-flex min-h-11 items-center rounded-full px-3 text-base font-medium transition-colors duration-150 hover:bg-muted hover:text-accent motion-reduce:transition-none"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-3">
            <LanguageToggle locale={locale} ariaLabel={t.nav.languageToggleAria} />
            {clerkKey ? (
              <Suspense>
                <Show when="signed-out">
                  <SignInButton>{t.nav.signIn}</SignInButton>
                  <SignUpButton>{t.nav.signUp}</SignUpButton>
                </Show>
                <Show when="signed-in">
                  <UserButton />
                </Show>
              </Suspense>
            ) : null}
          </div>
          <SwRegister />
        </div>
      </header>
      {/* focus:outline-none: skip-link target only, not a tab stop */}
      <div id="main-content" tabIndex={-1} className="pb-20 focus:outline-none lg:pb-0">
        {children}
      </div>
      <BottomNav locale={locale} t={t.bottomNav} mainNavAria={t.nav.mainNavAria} />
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
