"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { X } from "lucide-react";
import { localizedError } from "@/lib/error-messages";
import type { Locale } from "@/lib/i18n";
import { Badge } from "./ui/badge";
import { buttonCls } from "./ui/button";
import { Input, Textarea } from "./ui/field";

export interface CustomerEditorLabels {
  tags: string;
  tagsHint: string;
  addTagPlaceholder: string;
  addTag: string;
  saveTags: string;
  tagsSaved: string;
  notes: string;
  saveNotes: string;
  notesSaved: string;
  connectionError: string;
}

/** Tags + notes editor for the customer profile (PATCH /api/customers/:id). */
export default function CustomerEditor({
  customerId,
  initialTags,
  initialNotes,
  locale,
  labels,
}: {
  customerId: string;
  initialTags: string[];
  initialNotes: string | null;
  locale: Locale;
  labels: CustomerEditorLabels;
}) {
  const router = useRouter();
  const [tags, setTags] = useState<string[]>(initialTags);
  const [draftTag, setDraftTag] = useState("");
  const [notes, setNotes] = useState(initialNotes ?? "");
  const [busy, setBusy] = useState<"tags" | "notes" | null>(null);

  async function patch(body: Record<string, unknown>, kind: "tags" | "notes", doneLabel: string) {
    setBusy(kind);
    try {
      const res = await fetch(`/api/customers/${customerId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(localizedError(data.error, res.status, locale));
        return;
      }
      toast.success(doneLabel);
      router.refresh();
    } catch {
      toast.error(labels.connectionError);
    } finally {
      setBusy(null);
    }
  }

  function addTag() {
    const value = draftTag.trim();
    if (!value) return;
    setTags((prev) => (prev.includes(value) ? prev : [...prev, value].slice(0, 20)));
    setDraftTag("");
  }

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="tags-heading" className="rounded-2xl border border-border bg-card p-4">
        <h2 id="tags-heading" className="font-bold">
          {labels.tags}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{labels.tagsHint}</p>
        {tags.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <li key={tag}>
                <Badge variant="accent" className="gap-1.5 py-1 pe-1.5">
                  {tag}
                  <button
                    type="button"
                    aria-label={`${tag} ×`}
                    onClick={() => setTags((prev) => prev.filter((tg) => tg !== tag))}
                    className="grid size-5 cursor-pointer place-items-center rounded-full hover:bg-accent-soft"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </Badge>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex gap-2">
          <Input
            value={draftTag}
            onChange={(e) => setDraftTag(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTag();
              }
            }}
            placeholder={labels.addTagPlaceholder}
            aria-label={labels.addTagPlaceholder}
            className="min-w-0 flex-1"
          />
          <button
            type="button"
            onClick={addTag}
            className={buttonCls({ variant: "secondary", size: "sm" })}
          >
            {labels.addTag}
          </button>
        </div>
        <button
          type="button"
          disabled={busy === "tags"}
          onClick={() => void patch({ tags }, "tags", labels.tagsSaved)}
          className={buttonCls({ variant: "primary", size: "sm" }, "mt-3")}
        >
          {labels.saveTags}
        </button>
      </section>

      <section aria-labelledby="notes-heading" className="rounded-2xl border border-border bg-card p-4">
        <h2 id="notes-heading" className="font-bold">
          {labels.notes}
        </h2>
        <label htmlFor="customer-notes" className="sr-only">
          {labels.notes}
        </label>
        <Textarea
          id="customer-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className="mt-2"
        />
        <button
          type="button"
          disabled={busy === "notes"}
          onClick={() =>
            void patch({ notes: notes.trim() || null }, "notes", labels.notesSaved)
          }
          className={buttonCls({ variant: "primary", size: "sm" }, "mt-3")}
        >
          {labels.saveNotes}
        </button>
      </section>
    </div>
  );
}
