"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Dictionary, Locale } from "@/lib/i18n";
import { localizedError } from "@/lib/error-messages";
import { TEMPLATE_KEYS, type TemplateKey } from "@/lib/notifier";
import { errorNoticeCls } from "./ui";
import { primaryCtaCls } from "./ui/button";

export default function MessageTemplatesForm({
  templates,
  locale,
  t,
}: {
  templates: Record<TemplateKey, string>;
  locale: Locale;
  t: Dictionary["settings"];
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<TemplateKey, string>>(templates);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const labels: Record<TemplateKey, string> = {
    confirmed: t.confirmedLabel,
    shipped: t.shippedLabel,
    delivered: t.deliveredLabel,
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/sellers/templates", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ templates: values }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(localizedError(data.error, res.status, locale));
        return;
      }
      toast.success(t.saved);
      router.refresh();
    } catch {
      setError(t.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4" noValidate>
      <p className="text-sm text-muted-foreground">{t.templatesHint}</p>
      {TEMPLATE_KEYS.map((key) => (
        <label
          key={key}
          htmlFor={`template-${key}`}
          className="flex flex-col gap-1.5 text-sm font-bold"
        >
          {labels[key]}
          <textarea
            id={`template-${key}`}
            rows={4}
            className="w-full rounded-xl border border-border bg-card p-3 text-base font-normal transition-colors duration-150 focus:border-accent"
            value={values[key]}
            onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
          />
        </label>
      ))}
      {error && (
        <p role="alert" className={errorNoticeCls}>
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${primaryCtaCls} self-start`}>
        {t.save}
      </button>
    </form>
  );
}
