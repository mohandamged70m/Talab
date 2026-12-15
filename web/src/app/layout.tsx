import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Noto_Kufi_Arabic } from "next/font/google";
import { ClerkProvider, Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import SwRegister from "@/components/SwRegister";
import BottomNav from "@/components/BottomNav";
import "./globals.css";

const arabic = Noto_Kufi_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
});

export const metadata: Metadata = {
  title: "طلب | Talab",
  description:
    "حوّل طلبات واتساب وإنستجرام إلى طلبات منظمة في ثواني — Talab turns WhatsApp/Instagram order chats into clean, trackable orders.",
  icons: { apple: "/apple-touch-icon.png", icon: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const content = (
    <>
      <header className="flex flex-wrap items-center gap-4 border-b px-4 py-3">
        <Link href="/" className="text-xl font-bold">
          طلب
        </Link>
        <nav className="flex flex-wrap gap-4 text-lg">
          <Link href="/capture">التقاط طلب</Link>
          <Link href="/inbox">المسودات</Link>
          <Link href="/orders">الطلبات</Link>
          <Link href="/customers">العملاء</Link>
          <Link href="/summary">ملخص اليوم</Link>
        </nav>
        {clerkKey ? (
          <div className="ms-auto flex items-center gap-3">
            <Suspense>
              <Show when="signed-out">
                <SignInButton>تسجيل الدخول</SignInButton>
                <SignUpButton>إنشاء حساب</SignUpButton>
              </Show>
              <Show when="signed-in">
                <UserButton />
              </Show>
            </Suspense>
          </div>
        ) : null}
        <SwRegister />
      </header>
      <div className="pb-16 md:pb-0">{children}</div>
      <BottomNav />
    </>
  );
  return (
    <html lang="ar" dir="rtl" className={`${arabic.variable} h-full antialiased`}>
      {/* suppressHydrationWarning: browser extensions (e.g. Grammarly) inject data-* attributes on <body> before hydration */}
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {clerkKey ? (
          <ClerkProvider publishableKey={clerkKey}>{content}</ClerkProvider>
        ) : (
          content
        )}
      </body>
    </html>
  );
}
