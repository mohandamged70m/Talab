"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { localizedError } from "@/lib/error-messages";
import type { Locale } from "@/lib/i18n";
import { buttonCls } from "./ui/button";

/** One-tap "collected" action: marks the order paid, with toast undo. */
export default function MarkCollectedButton({
  orderId,
  locale,
  labels,
}: {
  orderId: string;
  locale: Locale;
  labels: { markCollected: string; markedPaid: string; undo: string; connectionError: string };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function setPaid(status: "paid" | "unpaid", showUndo: boolean) {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/payment`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ payment_status: status }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(localizedError(data.error, res.status, locale));
        return;
      }
      router.refresh();
      if (showUndo && status === "paid") {
        toast.success(labels.markedPaid, {
          duration: 10000,
          action: {
            label: labels.undo,
            onClick: () => void setPaid("unpaid", false),
          },
        });
      }
    } catch {
      toast.error(labels.connectionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void setPaid("paid", true)}
      className={buttonCls({ variant: "whatsapp", size: "sm" })}
    >
      {labels.markCollected}
    </button>
  );
}
