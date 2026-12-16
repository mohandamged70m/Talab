import { Suspense } from "react";
import CaptureForm from "@/components/CaptureForm";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import PageSkeleton from "@/components/PageSkeleton";
import { getDictionary, getLocale } from "@/lib/i18n";

async function CapturePageInner() {
  const [locale, session] = [await getLocale(), await requireBusinessPage()];
  const t = getDictionary(locale);
  if (!session.ok) return <ConfigNotice error={session.error} />;
  // Chat-style column: the greeting/thread live in CaptureForm; the page
  // only owns the centered reading column (the composer sticks within).
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6 sm:p-6">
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
