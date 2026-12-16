import { Suspense } from "react";
import Link from "next/link";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";
import { formatDateTime } from "@/lib/dates";
import { formatCount } from "@/lib/format";
import PageSkeleton from "@/components/PageSkeleton";
import { getDictionary, getLocale } from "@/lib/i18n";


interface DraftRow {
  id: string;
  source: string;
  raw_text: string | null;
  created_at: string;
  ai_result: { draft?: { items?: unknown[] }; extractionSource?: string } | null;
}

/** Unconfirmed Drafts (OQ11): the way back to a review screen after leaving it. */
async function InboxPageInner() {
  const [locale, session] = [await getLocale(), await requireBusinessPage()];
  const t = getDictionary(locale);
  const SOURCE_LABELS = t.inbox.sources;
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
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:p-6\">
      <h1 className="text-[28px] font-bold sm:text-3xl">{t.inbox.title}</h1>

      {drafts.length === 0 ? (
        <div className="flex flex-col items-start gap-4">
          <p className="text-lg text-muted-foreground">{t.inbox.empty}</p>
          <Link
            href="/capture"
            className="inline-flex min-h-12 items-center rounded-full bg-accent px-8 py-3 text-lg font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
          >
            {t.inbox.captureNew}
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {drafts.map((d) => (
            <Link
              key={d.id}
              href={`/inbox/${d.id}/review`}
              className="rounded-2xl border border-border bg-card p-4 transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="rounded-full bg-accent px-3 py-1 text-sm font-semibold text-accent-foreground">
                  {SOURCE_LABELS[d.source] ?? d.source}
                </span>
                <span className="text-sm text-muted-foreground">{formatDateTime(d.created_at, locale)}</span>
              </div>
              {d.raw_text ? (
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words">{d.raw_text}</p>
              ) : (
                <p className="mt-2 text-muted-foreground">
                  {d.source === "audio" ? t.inbox.voiceNote : t.inbox.uploadedImage}
                  {(d.ai_result?.draft?.items?.length ?? 0) > 0 &&
                    ` — ${formatCount(d.ai_result?.draft?.items?.length ?? 0, locale)} ${t.inbox.extractedSuffix}`}
                </p>
              )}
              <span className="mt-2 inline-block font-semibold text-accent underline underline-offset-4">
                {t.inbox.reviewAndConfirm}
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
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <InboxPageInner />
    </Suspense>
  );
}
