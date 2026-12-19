import { Suspense } from "react";
import type { Metadata } from "next";
import CaptureForm from "@/components/CaptureForm";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import PageSkeleton from "@/components/PageSkeleton";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.nav.capture };
}

async function CapturePageInner() {
  const [locale, session] = [await getLocale(), await requireSellerPage()];
  const t = getDictionary(locale);
  if (!session.ok) return <ConfigNotice error={session.error} />;
  // Chat-style column: the greeting/thread live in CaptureForm; the page
  // only owns the centered reading column (the composer sticks within).
  return (
    <main
      data-capture-view
      className="mx-auto flex h-[calc(100dvh_-_3.5625rem_-_env(safe-area-inset-top)_-_5.5rem_-_env(safe-area-inset-bottom))] min-h-0 w-full max-w-3xl flex-col gap-5 px-4 pt-6 sm:px-6 sm:pt-6 lg:h-[calc(100dvh-var(--topbar-height))] lg:p-6"
    >
      {/* Persistent heading (the chat greeting is visual only and
          disappears once a message exists). */}
      <h1 className="sr-only">{t.nav.capture}</h1>
      <CaptureForm
        locale={locale}
        t={{
          capture: t.capture,
          reviewForm: t.reviewForm,
          connectionError: t.connectionError,
        }}
      />
    </main>
  );
}

export default function CapturePage() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <CapturePageInner />
    </Suspense>
  );
}
