import { Suspense } from "react";
import CaptureForm from "@/components/CaptureForm";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import PageSkeleton from "@/components/PageSkeleton";
import { getDictionary, getLocale } from "@/lib/i18n";

/**
 * Lands here from WhatsApp's Share sheet (ticket 07, Android-first).
 * The shared text arrives as ?text= (see manifest share_target); it is
 * prefilled into the capture form for the normal review flow.
 */
async function ShareTargetPageInner({
  searchParams,
}: {
  searchParams: Promise<{ text?: string; title?: string; url?: string }>;
}) {
  const session = await requireBusinessPage();
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const locale = await getLocale();
  const t = getDictionary(locale);
  const { text, title, url } = await searchParams;
  const initialText = [title, text, url].filter(Boolean).join("\n");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6 sm:p-6">
      <h1 className="text-[28px] font-bold sm:text-3xl">{t.shareTarget.title}</h1>
      <CaptureForm
        initialText={initialText}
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

export default function ShareTargetPage({ searchParams }: { searchParams: Promise<{ text?: string; title?: string; url?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <ShareTargetPageInner searchParams={searchParams} />
    </Suspense>
  );
}
