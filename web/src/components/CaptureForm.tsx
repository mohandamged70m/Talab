"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { localizedError } from "@/lib/error-messages";
import type { Dictionary, Locale } from "@/lib/i18n";
import { validateMedia } from "@/lib/media";
import { CameraIcon, MicIcon } from "./icons";

interface IngestResponse {
  inboxItemId?: string;
  error?: string;
  message?: string;
}

const uploadLabelCls =
  "flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-card p-4 text-center text-sm font-semibold transition-colors duration-150 hover:border-accent focus-within:ring-2 focus-within:ring-accent motion-reduce:transition-none sm:text-base";

export default function CaptureForm({
  initialText = "",
  locale,
  t,
}: {
  initialText?: string;
  locale: Locale;
  t: Dictionary;
}) {
  const c = t.capture;
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleText(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, source: initialText ? "share_target" : "text" }),
      });
      const data = (await res.json()) as IngestResponse;
      if (!res.ok || !data.inboxItemId) {
        setError(localizedError(data.error, res.status, locale));
        document.getElementById("order-text")?.focus();
        return;
      }
      router.push(`/inbox/${data.inboxItemId}/review`);
    } catch {
      setError(t.connectionError);
      document.getElementById("order-text")?.focus();
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(file: File | null) {
    if (!file) return;
    setError(null);
    // Fast-fail oversize/unsupported files before burning mobile data.
    const invalid = validateMedia(file.type, file.size);
    if (invalid) {
      setError(localizedError(invalid, undefined, locale));
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/ingest", { method: "POST", body: form });
      const data = (await res.json()) as IngestResponse;
      if (!res.ok || !data.inboxItemId) {
        setError(localizedError(data.error, res.status, locale));
        return;
      }
      router.push(`/inbox/${data.inboxItemId}/review`);
    } catch {
      setError(t.connectionError);
    } finally {
      setBusy(false);
    }
  }

  // Reset the input after reading the file so picking the same file again re-triggers.
  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    void handleFile(file);
    e.target.value = "";
  }

  const errorId = error ? "capture-error" : undefined;

  return (
    <div className="flex w-full max-w-xl flex-col gap-6">
      <form onSubmit={handleText} className="flex flex-col gap-3">
        <label htmlFor="order-text" className="text-lg font-semibold">
          {c.label}
        </label>
        <textarea
          id="order-text"
          name="order_text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          required
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          placeholder={c.placeholder}
          className="rounded-xl border border-border bg-card p-3 text-lg"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-8 py-3 text-lg font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50 motion-reduce:transition-none"
        >
          {busy ? c.extracting : c.extract}
        </button>
      </form>

      <div className="grid grid-cols-2 gap-3">
        <label className={uploadLabelCls}>
          <CameraIcon className="size-8 text-accent" />
          <span>{c.uploadScreenshot}</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={onPick}
          />
        </label>
        <label className={uploadLabelCls}>
          <MicIcon className="size-8 text-accent" />
          <span>{c.uploadAudio}</span>
          <input
            type="file"
            accept="audio/*"
            className="sr-only"
            disabled={busy}
            onChange={onPick}
          />
        </label>
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200"
        >
          {error}
        </p>
      )}
    </div>
  );
}
