"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { arabicError } from "@/lib/error-messages";

const NEXT_LABELS: Record<string, string> = {
  preparing: "قيد التجهيز",
  shipped: "تم الشحن",
  delivered: "تم التوصيل",
  cancelled: "إلغاء",
};

export default function TransitionButtons({
  orderId,
  allowedNext,
}: {
  orderId: string;
  allowedNext: string[];
}) {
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
        setError(arabicError(data.error, res.status));
        router.refresh();
        return;
      }
      router.refresh();
    } catch {
      setError("تعذّر الاتصال بالخادم");
    } finally {
      setBusy(false);
    }
  }

  if (allowedNext.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {allowedNext.map((to) => (
        <button
          key={to}
          type="button"
          disabled={busy}
          onClick={() => void move(to)}
          className="rounded-full border border-teal-700 px-4 py-2 font-semibold text-teal-700 disabled:opacity-50"
        >
          {NEXT_LABELS[to] ?? to}
        </button>
      ))}
      {error && (
        <span role="alert" className="text-red-600">
          {error}
        </span>
      )}
    </div>
  );
}
