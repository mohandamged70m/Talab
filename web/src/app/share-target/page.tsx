import { Suspense } from "react";
import CaptureForm from "@/components/CaptureForm";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";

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

  const { text, title, url } = await searchParams;
  const initialText = [title, text, url].filter(Boolean).join("\n");

  return (
    <main className="flex flex-1 flex-col items-center gap-6 p-8">
      <h1 className="text-3xl font-bold">طلب مُشارَك</h1>
      <CaptureForm initialText={initialText} />
    </main>
  );
}

export default function ShareTargetPage({ searchParams }: { searchParams: Promise<{ text?: string; title?: string; url?: string }> }) {
  return (
    <Suspense>
      <ShareTargetPageInner searchParams={searchParams} />
    </Suspense>
  );
}
