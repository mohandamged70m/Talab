"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Printer, Share2 } from "lucide-react";
import { buttonCls } from "./ui/button";

/** Print + share actions for the end-of-day summary report. */
export default function SummaryActions({
  reportText,
  printLabel,
  shareLabel,
  copiedLabel,
}: {
  reportText: string;
  printLabel: string;
  shareLabel: string;
  copiedLabel: string;
}) {
  const [busy, setBusy] = useState(false);

  async function share() {
    setBusy(true);
    try {
      const nav = navigator as Navigator & {
        share?: (data: { text: string }) => Promise<void>;
        clipboard?: Clipboard;
      };
      if (typeof nav.share === "function") {
        await nav.share({ text: reportText }).catch(() => undefined);
        return;
      }
      if (nav.clipboard) await nav.clipboard.writeText(reportText);
      toast.success(copiedLabel);
    } catch {
      toast.success(copiedLabel);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <button
        type="button"
        disabled={busy}
        onClick={() => void share()}
        className={buttonCls({ variant: "secondary", size: "sm" })}
      >
        <Share2 className="size-4" aria-hidden="true" />
        {shareLabel}
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className={buttonCls({ variant: "secondary", size: "sm" })}
      >
        <Printer className="size-4" aria-hidden="true" />
        {printLabel}
      </button>
    </div>
  );
}
