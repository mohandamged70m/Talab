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
  t: Pick<Dictionary, "transition" | "connectionError">;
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
      {allowedNext.map((to, i) => (
        <button
          key={to}
          type="button"
          disabled={busy}
          onClick={() => void move(to)}
          aria-busy={busy || undefined}
          className={`inline-flex min-h-11 items-center rounded-full px-4 py-2 font-semibold transition-all duration-150 active:scale-[0.97] disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 ${
            i === 0
              ? "bg-accent text-accent-foreground hover:bg-accent-hover"
              : "border-2 border-accent text-accent hover:bg-muted"
          }`}
        >
          {busy ? t.transition.updating : (NEXT_LABELS[to] ?? to)}
        </button>
      ))}
      {error && (
        <span role="alert" className="font-medium text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
