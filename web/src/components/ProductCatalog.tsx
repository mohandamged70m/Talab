"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Product } from "@/lib/data/types";
import type { Dictionary, Locale } from "@/lib/i18n";
import { localizedError } from "@/lib/error-messages";
import { formatMoneyEGP } from "@/lib/format";
import { toWesternDigits } from "@/lib/phone";
import { errorNoticeCls, primaryCtaCls, secondaryCtaCls } from "./ui";

type ProductsT = Dictionary["products"];

/** Empty means 0; anything negative/non-numeric is invalid. */
function parsePrice(raw: string): number | null {
  const t = (toWesternDigits(raw.trim()) ?? "").replace(/[٫]/g, ".");
  if (!t) return 0;
  if (!/^\d+(?:\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export default function ProductCatalog({
  products,
  locale,
  t,
}: {
  products: Product[];
  locale: Locale;
  t: ProductsT;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [aliases, setAliases] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setEditingId(null);
    setName("");
    setPrice("");
    setAliases("");
    setError(null);
  }

  function startEdit(p: Product) {
    setEditingId(p.id);
    setName(p.name);
    setPrice(String(p.price));
    setAliases((p.aliases ?? []).join(", "));
    setError(null);
    document.getElementById("product-name")?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!name.trim()) return;
    const parsedPrice = parsePrice(price);
    if (parsedPrice === null) {
      setError(t.priceInvalid);
      return;
    }
    setBusy("save");
    try {
      const payload = {
        name: name.trim(),
        price: parsedPrice,
        aliases: aliases
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
      };
      const res = await fetch(editingId ? `/api/products/${editingId}` : "/api/products", {
        method: editingId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(localizedError(data.error, res.status, locale));
        return;
      }
      toast.success(t.savedToast);
      reset();
      router.refresh();
    } catch {
      setError(t.saveFailed);
    } finally {
      setBusy(null);
    }
  }

  async function remove(p: Product) {
    if (!window.confirm(t.deleteConfirm)) return;
    setBusy(`delete:${p.id}`);
    setError(null);
    try {
      const res = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(localizedError(data.error, res.status, locale));
        return;
      }
      toast.success(t.deletedToast);
      if (editingId === p.id) reset();
      router.refresh();
    } catch {
      setError(t.deleteFailed);
    } finally {
      setBusy(null);
    }
  }

  async function toggleActive(p: Product) {
    setBusy(`toggle:${p.id}`);
    setError(null);
    try {
      const res = await fetch(`/api/products/${p.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ active: !p.active }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(localizedError(data.error, res.status, locale));
        return;
      }
      router.refresh();
    } catch {
      setError(t.saveFailed);
    } finally {
      setBusy(null);
    }
  }

  const inputCls =
    "w-full rounded-xl border border-border bg-card p-3 transition-colors duration-150 focus:border-accent";
  const labelCls = "flex flex-col gap-1.5 text-sm font-bold";

  return (
    <div className="flex flex-col gap-6">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
        noValidate
      >
        <h2 className="text-lg font-bold">
          {editingId ? t.edit : t.add}
        </h2>
        <label htmlFor="product-name" className={labelCls}>
          {t.name}
          <input
            id="product-name"
            className={inputCls}
            placeholder={t.namePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
        <div className="flex flex-wrap items-end gap-3">
          <label htmlFor="product-price" className={`${labelCls} min-w-32 flex-1`}>
            {t.price}
            <input
              id="product-price"
              type="text"
              inputMode="decimal"
              dir="ltr"
              className={inputCls}
              placeholder={t.pricePlaceholder}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>
          <label htmlFor="product-aliases" className={`${labelCls} min-w-48 flex-[2]`}>
            {t.aliases}
            <input
              id="product-aliases"
              className={inputCls}
              placeholder={t.aliasesPlaceholder}
              value={aliases}
              onChange={(e) => setAliases(e.target.value)}
            />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">{t.aliasesHint}</p>
        {error && (
          <p role="alert" className={errorNoticeCls}>
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy !== null} className={primaryCtaCls}>
            {t.save}
          </button>
          {editingId && (
            <button type="button" onClick={reset} disabled={busy !== null} className={secondaryCtaCls}>
              {t.cancel}
            </button>
          )}
        </div>
      </form>

      {products.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-card px-5 py-6 text-muted-foreground">
          {t.empty}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {products.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-bold">
                  <span className="truncate">{p.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      p.active ? "bg-accent-soft text-accent" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {p.active ? t.active : t.inactive}
                  </span>
                </p>
                <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
                  {formatMoneyEGP(Number(p.price), locale)}
                  {(p.aliases ?? []).length > 0 && (
                    <span className="ms-2">
                      · {t.aliasesShort}: {(p.aliases ?? []).join("، ")}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-label={`${t.editAria}: ${p.name}`}
                  onClick={() => startEdit(p)}
                  disabled={busy !== null}
                  className={secondaryCtaCls}
                >
                  {t.edit}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleActive(p)}
                  disabled={busy !== null}
                  className={secondaryCtaCls}
                >
                  {p.active ? t.deactivate : t.activate}
                </button>
                <button
                  type="button"
                  aria-label={`${t.deleteAria}: ${p.name}`}
                  onClick={() => void remove(p)}
                  disabled={busy !== null}
                  className="inline-flex min-h-10 items-center justify-center rounded-full border-2 border-danger px-4 py-1.5 text-sm font-semibold text-danger transition-colors duration-150 hover:bg-danger-soft disabled:opacity-50 motion-reduce:transition-none"
                >
                  {t.delete}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
