"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { arabicError } from "@/lib/error-messages";

export default function SetupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("اكتب اسم النشاط التجاري أولاً.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/businesses", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json()) as { error?: string };
      if (res.status === 409) {
        // Already set up (e.g. double submit) — straight into the app.
        router.replace("/capture");
        router.refresh();
        return;
      }
      if (!res.ok) {
        setError(arabicError(data.error, res.status));
        return;
      }
      router.replace("/capture");
      router.refresh();
    } catch {
      setError("تعذّر الاتصال بالخادم");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-md flex-col gap-4">
      <label className="flex flex-col gap-1 text-lg font-semibold">
        اسم النشاط التجاري
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="مثال: محل نور للعبايات"
          autoComplete="organization"
          className="w-full rounded-xl border p-3 text-lg font-normal"
        />
      </label>
      <p className="text-sm opacity-70">
        سيظهر هذا الاسم في طلباتك. العملة الافتراضية: الجنيه المصري (ج.م) — يمكنك تغيير أي شيء لاحقاً.
      </p>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white disabled:opacity-50"
      >
        {busy ? "جارٍ الإنشاء…" : "إنشاء النشاط التجاري والبدء"}
      </button>
    </form>
  );
}
