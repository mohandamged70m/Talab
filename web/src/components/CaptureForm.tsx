"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { arabicError } from "@/lib/error-messages";
import { validateMedia } from "@/lib/media";

interface IngestResponse {
  inboxItemId?: string;
  error?: string;
  message?: string;
}

export default function CaptureForm({ initialText = "" }: { initialText?: string }) {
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
        setError(arabicError(data.error, res.status));
        return;
      }
      router.push(`/inbox/${data.inboxItemId}/review`);
    } catch {
      setError("تعذّر الاتصال بالخادم");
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
      setError(arabicError(invalid));
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/ingest", { method: "POST", body: form });
      const data = (await res.json()) as IngestResponse;
      if (!res.ok || !data.inboxItemId) {
        setError(arabicError(data.error, res.status));
        return;
      }
      router.push(`/inbox/${data.inboxItemId}/review`);
    } catch {
      setError("تعذّر الاتصال بالخادم");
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

  return (
    <div className="flex w-full max-w-xl flex-col gap-6">
      <form onSubmit={handleText} className="flex flex-col gap-3">
        <label htmlFor="order-text" className="text-lg font-semibold">
          الصق رسالة الطلب
        </label>
        <textarea
          id="order-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          required
          placeholder="مثال: أنا سارة 01012345678 عايزة 2 عباية مقاس L، العنوان مدينة نصر…"
          className="rounded-xl border p-3 text-lg"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white disabled:opacity-50"
        >
          {busy ? "جارٍ المعالجة…" : "استخراج الطلب"}
        </button>
      </form>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border p-4 text-center">
          <span className="text-2xl">📸</span>
          <span>رفع لقطة شاشة</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={busy}
            onChange={onPick}
          />
        </label>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border p-4 text-center">
          <span className="text-2xl">🎙️</span>
          <span>رفع رسالة صوتية</span>
          <input
            type="file"
            accept="audio/*"
            className="hidden"
            disabled={busy}
            onChange={onPick}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}
