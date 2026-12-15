import { Suspense } from "react";
import CaptureForm from "@/components/CaptureForm";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";

async function CapturePageInner() {
  const session = await requireBusinessPage();
  if (!session.ok) return <ConfigNotice error={session.error} />;
  return (
    <main className="flex flex-1 flex-col items-center gap-6 p-8">
      <h1 className="text-3xl font-bold">التقاط طلب جديد</h1>
      <CaptureForm />
    </main>
  );
}

export default function CapturePage() {
  return (
    <Suspense>
      <CapturePageInner />
    </Suspense>
  );
}
