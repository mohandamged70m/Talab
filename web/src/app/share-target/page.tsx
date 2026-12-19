import { Suspense } from "react";
import CaptureForm from "@/components/CaptureForm";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import PageSkeleton from "@/components/PageSkeleton";
import { getDictionary, getLocale } from "@/lib/i18n";
import { MAX_TEXT_CHARS } from "@/lib/media";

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
  const session = await requireSellerPage();
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const locale = await getLocale();
  const t = getDictionary(locale);
  const { text, title, url } = await searchParams;
  const initialText = [title, text, url].filter(Boolean).join("\n").slice(0, MAX_TEXT_CHARS);

  return (
    <main
      data-capture-view
      className="mx-auto flex h-[calc(100dvh_-_3.5625rem_-_env(safe-area-inset-top)_-_5.5rem_-_env(safe-area-inset-bottom))] min-h-0 w-full max-w-2xl flex-col gap-5 px-4 pt-6 sm:px-6 sm:pt-6 lg:h-[calc(100dvh-var(--topbar-height))] lg:p-6"
    >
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
