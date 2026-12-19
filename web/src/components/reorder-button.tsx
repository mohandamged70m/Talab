"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RefreshCcw } from "lucide-react";
import { localizedError } from "@/lib/error-messages";
import type { Locale } from "@/lib/i18n";
import { buttonCls } from "./ui/button";

/** Reorder shortcut: creates a prefilled draft from the last order. */
export default function ReorderButton({
  customerId,
  locale,
  label,
  hint,
  noOrdersLabel,
  connectionError,
}: {
  customerId: string;
  locale: Locale;
  label: string;
  hint: string;
  noOrdersLabel: string;
  connectionError: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function reorder() {
    setBusy(true);
    try {
      const res = await fetch(`/api/customers/${customerId}/reorder`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        captureId?: string;
      };
      if (!res.ok || !data.captureId) {
        toast.error(
          data.error === "no_previous_order"
            ? noOrdersLabel
            : localizedError(data.error, res.status, locale),
        );
        return;
      }
      router.push(`/inbox/${data.captureId}/review`);
    } catch {
      toast.error(connectionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-accent/30 bg-accent-soft/50 p-4">
      <button
        type="button"
        disabled={busy}
        onClick={() => void reorder()}
        className={buttonCls({ variant: "primary", size: "md" }, "self-start")}
      >
        <RefreshCcw className="size-4.5" aria-hidden="true" />
        {label}
      </button>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}
