"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { localizedError } from "@/lib/error-messages";
import type { Dictionary, Locale } from "@/lib/i18n";

export default function SetupForm({ locale, t }: { locale: Locale; t: Dictionary }) {
  const c = t.setupForm;
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function fail(message: string) {
    setError(message);
    document.getElementById("business-name")?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      fail(c.emptyNameError);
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
        fail(localizedError(data.error, res.status, locale));
        return;
      }
      router.replace("/capture");
      router.refresh();
    } catch {
      fail(t.connectionError);
    } finally {
      setBusy(false);
    }
  }

  const errorId = error ? "business-name-error" : undefined;

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-md flex-col gap-4">
      <label htmlFor="business-name" className="flex flex-col gap-1 text-lg font-semibold">
        {c.label}
        <input
          id="business-name"
          name="business_name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={c.placeholder}
          autoComplete="organization"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : "business-name-hint"}
          className="w-full rounded-xl border border-border bg-card p-3 text-lg font-normal"
        />
      </label>
      <p id="business-name-hint" className="text-sm text-muted-foreground">
        {c.hint}
      </p>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200"
        >
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-8 py-3 text-lg font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50 motion-reduce:transition-none"
      >
        {busy ? c.creating : c.create}
      </button>
    </form>
  );
}
