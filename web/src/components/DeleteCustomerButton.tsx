"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { localizedError } from "@/lib/error-messages";
import type { Dictionary, Locale } from "@/lib/i18n";
import { errorNoticeCls } from "./ui";
import { buttonCls } from "./ui/button";

export default function DeleteCustomerButton({
  customerId,
  locale,
  t,
}: {
  customerId: string;
  locale: Locale;
  t: Pick<Dictionary, "customerDetail" | "connectionError">;
}) {
  const c = t.customerDetail;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (busy) return;
    if (!window.confirm(c.deleteCustomerConfirm)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/customers/${customerId}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(localizedError(data.error, res.status, locale));
        router.refresh();
        return;
      }
      router.replace("/customers");
      router.refresh();
    } catch {
      setError(t.connectionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={() => void handleDelete()}
        disabled={busy}
        aria-busy={busy || undefined}
        className={buttonCls({ variant: "danger-outline", size: "sm" })}
      >
        {busy ? c.deleting : c.deleteCustomer}
      </button>
      {error && (
        <p role="alert" className={errorNoticeCls}>
          {error}
        </p>
      )}
    </div>
  );
}
