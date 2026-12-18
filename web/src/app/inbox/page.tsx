import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";
import { formatDateTime } from "@/lib/dates";
import { formatCount } from "@/lib/format";
import PageSkeleton from "@/components/PageSkeleton";
import EmptyState, { EmptyIcon } from "@/components/EmptyState";
import { DraftIcon, ForwardIcon } from "@/components/icons";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.inbox.title };
}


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
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:p-6">
      <h1 className="text-[28px] font-bold sm:text-3xl">{t.inbox.title}</h1>

      {drafts.length === 0 ? (
        <EmptyState
          icon={
            <EmptyIcon>
              <DraftIcon className="size-6" />
            </EmptyIcon>
          }
          text={t.inbox.empty}
          href="/capture"
          cta={t.inbox.captureNew}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {drafts.map((d) => (
            <Link
              key={d.id}
              href={`/inbox/${d.id}/review`}
              className="rounded-2xl border border-border bg-card p-4 transition-all duration-150 hover:border-accent hover:shadow-lift motion-reduce:transition-none"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-sm font-bold text-accent">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
                  {SOURCE_LABELS[d.source] ?? d.source}
                </span>
                <span className="text-sm tabular-nums text-muted-foreground">{formatDateTime(d.created_at, locale)}</span>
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
              <span className="mt-3 inline-flex items-center gap-1 font-bold text-accent">
                {t.inbox.reviewAndConfirm}
                <ForwardIcon className="size-4" />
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
