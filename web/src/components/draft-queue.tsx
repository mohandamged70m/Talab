"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { DraftIcon, ForwardIcon } from "@/components/icons";
import EmptyState, { EmptyIcon } from "@/components/EmptyState";
import { buttonCls } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDateTime } from "@/lib/dates";
import { formatCount } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { notifyDraftsChanged } from "./use-pending-drafts";

export interface DraftQueueItem {
  id: string;
  source: string;
  rawText: string | null;
  createdAt: string;
  itemCount: number;
  /** Extraction flagged at least one field as low-confidence. */
  needsReview: boolean;
  payload: {
    customer_name: string | null;
    phone: string | null;
    address: string | null;
    items: Array<{
      name: string;
      quantity: number;
      variant: string | null;
      /** null = unknown; the server fills it from the catalog. */
      unit_price: number | null;
    }>;
    delivery_fee: number;
    delivery_notes: string | null;
    payment_hint: string | null;
  };
}

export interface DraftQueueLabels {
  empty: string;
  captureNew: string;
  voiceNote: string;
  uploadedImage: string;
  extractedSuffix: string;
  reviewAndConfirm: string;
  sources: Record<string, string>;
  selectDraft: string;
  selectAll: string;
  bulkConfirm: string;
  bulkDiscard: string;
  bulkConfirmDone: string;
  bulkDiscardDone: string;
  undo: string;
  bulkPartial: string;
  needsReply: string;
  needsReview: string;
  bulkNeedsReview: string;
  unpricedItems: string;
  connectionError: string;
}

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export default function DraftQueue({
  drafts,
  locale,
  labels,
}: {
  drafts: DraftQueueItem[];
  locale: Locale;
  labels: DraftQueueLabels;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => new Date().getTime());

  if (drafts.length === 0) {
    return (
      <EmptyState
        icon={
          <EmptyIcon>
            <DraftIcon className="size-6" />
          </EmptyIcon>
        }
        text={labels.empty}
        href="/capture"
        cta={labels.captureNew}
      />
    );
  }

  function toggle(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function confirmOne(
    draft: DraftQueueItem,
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch("/api/orders/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ captureId: draft.id, ...draft.payload }),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: data.error };
  }

  async function discardOne(id: string): Promise<boolean> {
    const res = await fetch(`/api/captures/${id}`, { method: "DELETE" });
    return res.ok;
  }

  async function undo(action: "unconfirm" | "restore", ids: string[]) {
    for (const id of ids) {
      await fetch(`/api/captures/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      }).catch(() => null);
    }
    router.refresh();
  }

  async function bulkConfirm() {
    const targets = drafts.filter((d) => selected.has(d.id));
    if (targets.length === 0 || busy) return;
    // Low-confidence drafts must be opened and checked by the seller:
    // bulk confirm would ship guessed names, phones or quantities.
    const ready = targets.filter((d) => !d.needsReview);
    const blocked = targets.length - ready.length;
    if (ready.length === 0) {
      toast.warning(labels.bulkNeedsReview);
      return;
    }
    setBusy(true);
    const done: string[] = [];
    let failed = 0;
    let unpriced = false;
    for (const draft of ready) {
      const result = await confirmOne(draft).catch(
        (): { ok: boolean; error?: string } => ({ ok: false }),
      );
      if (result.ok) done.push(draft.id);
      else {
        failed += 1;
        if (result.error === "unpriced_items") unpriced = true;
      }
    }
    setBusy(false);
    setSelected(new Set());
    router.refresh();
    notifyDraftsChanged();
    if (unpriced) toast.error(labels.unpricedItems);
    else if (blocked > 0) toast.warning(labels.bulkNeedsReview);
    else if (failed > 0) toast.warning(labels.bulkPartial);
    else {
      toast.success(labels.bulkConfirmDone, {
        duration: 10000,
        action: { label: labels.undo, onClick: () => void undo("unconfirm", done) },
      });
    }
  }

  async function bulkDiscard() {
    const targets = drafts.filter((d) => selected.has(d.id));
    if (targets.length === 0 || busy) return;
    setBusy(true);
    const done: string[] = [];
    let failed = 0;
    for (const draft of targets) {
      const ok = await discardOne(draft.id).catch(() => false);
      if (ok) done.push(draft.id);
      else failed += 1;
    }
    setBusy(false);
    setSelected(new Set());
    router.refresh();
    notifyDraftsChanged();
    if (failed > 0) toast.warning(labels.bulkPartial);
    else {
      toast.success(labels.bulkDiscardDone, {
        duration: 10000,
        action: { label: labels.undo, onClick: () => void undo("restore", done) },
      });
    }
  }

  const allChecked = selected.size === drafts.length && drafts.length > 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
          <Checkbox
            checked={allChecked}
            onCheckedChange={(v) =>
              setSelected(v === true ? new Set(drafts.map((d) => d.id)) : new Set())
            }
            aria-label={labels.selectAll}
          />
          {labels.selectAll}
          <span className="tabular-nums text-muted-foreground">
            ({formatCount(selected.size, locale)}/{formatCount(drafts.length, locale)})
          </span>
        </label>
        {selected.size > 0 && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void bulkConfirm()}
              className={buttonCls({ variant: "primary", size: "sm" })}
            >
              {labels.bulkConfirm}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void bulkDiscard()}
              className={buttonCls({ variant: "danger", size: "sm" })}
            >
              {labels.bulkDiscard}
            </button>
          </>
        )}
      </div>

      {drafts.map((d) => {
        const old = now - new Date(d.createdAt).getTime() > TWO_HOURS_MS;
        return (
          <article
            key={d.id}
            className="flex gap-3 rounded-2xl border border-border bg-card p-4 transition duration-150 hover:border-accent hover:shadow-lift motion-reduce:transition-none"
          >
            <Checkbox
              checked={selected.has(d.id)}
              onCheckedChange={(v) => toggle(d.id, v === true)}
              aria-label={`${labels.selectDraft}: ${formatDateTime(d.createdAt, locale)}`}
              className="mt-1"
            />
            <Link href={`/inbox/${d.id}/review`} className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-sm font-bold text-accent">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
                  {labels.sources[d.source] ?? d.source}
                </span>
                <span className="flex items-center gap-2">
                  {d.needsReview && (
                    <span className="rounded-full bg-warn-soft px-2.5 py-0.5 text-xs font-bold text-warn">
                      {labels.needsReview}
                    </span>
                  )}
                  {old && (
                    <span className="rounded-full bg-warn-soft px-2.5 py-0.5 text-xs font-bold text-warn">
                      {labels.needsReply}
                    </span>
                  )}
                  <span className="text-sm tabular-nums text-muted-foreground">
                    {formatDateTime(d.createdAt, locale)}
                  </span>
                </span>
              </div>
              {d.rawText ? (
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words">{d.rawText}</p>
              ) : (
                <p className="mt-2 text-muted-foreground">
                  {d.source === "audio" ? labels.voiceNote : labels.uploadedImage}
                  {d.itemCount > 0 &&
                    ` — ${formatCount(d.itemCount, locale)} ${labels.extractedSuffix}`}
                </p>
              )}
              <span className="mt-3 inline-flex items-center gap-1 font-bold text-accent">
                {labels.reviewAndConfirm}
                <ForwardIcon className="size-4" />
              </span>
            </Link>
          </article>
        );
      })}
    </div>
  );
}
