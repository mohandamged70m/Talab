import { Suspense } from "react";
import Link from "next/link";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";
import { formatDateTimeAr } from "@/lib/dates";

const SOURCE_LABELS: Record<string, string> = {
  text: "نص مُلصق",
  share_target: "مُشاركة",
  image: "لقطة شاشة",
  audio: "رسالة صوتية",
};

interface DraftRow {
  id: string;
  source: string;
  raw_text: string | null;
  created_at: string;
  ai_result: { draft?: { items?: unknown[] }; extractionSource?: string } | null;
}

/** Unconfirmed Drafts (OQ11): the way back to a review screen after leaving it. */
async function InboxPageInner() {
  const session = await requireBusinessPage();
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const supabase = createServiceClient();
  const { data } = await supabase
    .from("inbox_items")
    .select("id, source, raw_text, created_at, ai_result")
    .eq("business_id", session.businessId)
    .eq("status", "draft")
    .order("created_at", { ascending: false })
    .limit(100);
  const drafts = (data ?? []) as unknown as DraftRow[];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <h1 className="text-3xl font-bold">مسودات بانتظار التأكيد</h1>

      {drafts.length === 0 ? (
        <div className="flex flex-col items-start gap-4">
          <p className="text-lg opacity-70">لا توجد مسودات الآن. كل الطلبات المُلتقطة تم تأكيدها.</p>
          <Link
            href="/capture"
            className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white"
          >
            التقاط طلب جديد
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {drafts.map((d) => (
            <Link
              key={d.id}
              href={`/inbox/${d.id}/review`}
              className="rounded-2xl border p-4 transition hover:border-teal-700 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="rounded-full bg-teal-700 px-3 py-1 text-sm font-semibold text-white">
                  {SOURCE_LABELS[d.source] ?? d.source}
                </span>
                <span className="text-sm opacity-70">{formatDateTimeAr(d.created_at)}</span>
              </div>
              {d.raw_text ? (
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap">{d.raw_text}</p>
              ) : (
                <p className="mt-2 opacity-70">
                  {d.source === "audio" ? "رسالة صوتية" : "صورة مُرفوعة"}
                  {(d.ai_result?.draft?.items?.length ?? 0) > 0 &&
                    ` — ${d.ai_result?.draft?.items?.length} منتجات مستخرجة`}
                </p>
              )}
              <span className="mt-2 inline-block font-semibold text-teal-700 underline">
                مراجعة وتأكيد
              </span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}

export default function InboxPage() {
  return (
    <Suspense>
      <InboxPageInner />
    </Suspense>
  );
}
