import { Suspense } from "react";
import CaptureForm from "@/components/CaptureForm";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import PageSkeleton from "@/components/PageSkeleton";
import { getDictionary, getLocale } from "@/lib/i18n";

async function CapturePageInner() {
  const [locale, session] = [await getLocale(), await requireBusinessPage()];
  const t = getDictionary(locale);
  if (!session.ok) return <ConfigNotice error={session.error} />;
  return (
    <main className="flex flex-1 flex-col items-center gap-6 px-4 py-8 sm:p-8\">
      <h1 className="text-[28px] font-bold sm:text-3xl">{t.capture.title}</h1>
      <p className="max-w-xl text-center text-muted-foreground">{t.capture.subtitle}</p>
      <CaptureForm locale={locale} t={t} />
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
