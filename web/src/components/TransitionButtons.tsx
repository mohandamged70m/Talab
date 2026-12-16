"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { localizedError } from "@/lib/error-messages";
import type { Dictionary, Locale } from "@/lib/i18n";

export default function TransitionButtons({
  orderId,
  allowedNext,
  locale,
  t,
}: {
  orderId: string;
  allowedNext: string[];
  locale: Locale;
  t: Dictionary;
}) {
  const NEXT_LABELS = t.transition.labels;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function move(to: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/transition`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(localizedError(data.error, res.status, locale));
        router.refresh();
        return;
      }
      router.refresh();
    } catch {
      setError(t.connectionError);
    } finally {
      setBusy(false);
    }
  }

  if (allowedNext.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {allowedNext.map((to) => (
        <button
          key={to}
          type="button"
          disabled={busy}
          onClick={() => void move(to)}
          className="inline-flex min-h-11 items-center rounded-full border-2 border-accent px-4 py-2 font-semibold text-accent transition-colors duration-150 hover:bg-muted disabled:opacity-50 motion-reduce:transition-none"
        >
          {busy ? t.transition.updating : (NEXT_LABELS[to] ?? to)}
        </button>
      ))}
      {error && (
        <span role="alert" className="text-red-700 dark:text-red-300">
          {error}
        </span>
      )}
    </div>
  );
}
