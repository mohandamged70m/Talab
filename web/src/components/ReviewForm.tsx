"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { localizedError } from "@/lib/error-messages";
import type { Dictionary, Locale } from "@/lib/i18n";
import { normalizePhoneE164 } from "@/lib/phone";

export interface DraftItem {
  name: string;
  quantity: number | null;
  variant: string | null;
}

export interface DraftView {
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  items: DraftItem[];
  delivery_notes: string | null;
  payment_hint: string | null;
}



type FieldErrors = Partial<Record<"phone" | "quantity" | "total", string>>;

const noticeCls =
  "rounded-xl bg-amber-50 p-3 text-amber-900 dark:bg-amber-950 dark:text-amber-100";
const fieldErrorCls = "text-sm font-medium text-red-700 dark:text-red-300";

export default function ReviewForm({
  inboxItemId,
  draft,
  highlightedFields,
  extractionSource,
  rawText,
  locale,
  t,
}: {
  inboxItemId: string;
  draft: DraftView;
  highlightedFields: string[];
  extractionSource: "gemini" | "manual";
  rawText: string | null;
  locale: Locale;
  t: Dictionary;
}) {
  const c = t.reviewForm;
  const FIELD_LABELS = c.fields;
  const router = useRouter();
  const [name, setName] = useState(draft.customer_name ?? "");
  const [phone, setPhone] = useState(draft.phone ?? "");
  const [address, setAddress] = useState(draft.address ?? "");
  const [notes, setNotes] = useState(draft.delivery_notes ?? "");
  const [payment, setPayment] = useState(draft.payment_hint ?? "");
  const [total, setTotal] = useState("");
  const [items, setItems] = useState<DraftItem[]>(
    draft.items.length > 0 ? draft.items : [{ name: "", quantity: 1, variant: null }],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const hl = (field: string) =>
    highlightedFields.includes(field) ? "ring-2 ring-amber-500 bg-amber-50 dark:bg-amber-950" : "";

  function updateItem(i: number, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  function failField(field: keyof FieldErrors, message: string, focusId: string) {
    setError(message);
    setFieldErrors({ [field]: message });
    document.getElementById(focusId)?.focus();
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    // Client-side checks first: Arabic reasons beat a cryptic server 400.
    // Each failure names its field inline and moves focus to it.
    if (phone.trim() && !normalizePhoneE164(phone)) {
      failField("phone", localizedError("invalid_phone", undefined, locale), "phone");
      return;
    }
    const badQtyIndex = items.findIndex(
      (i) => i.name.trim() && (!Number.isInteger(i.quantity) || (i.quantity ?? 0) < 1),
    );
    if (badQtyIndex >= 0) {
      failField(
        "quantity",
        c.quantityInvalid,
        `item-quantity-${badQtyIndex}`,
      );
      return;
    }
    const totalNum = total.trim() ? Number(total) : null;
    if (totalNum != null && (!Number.isFinite(totalNum) || totalNum < 0)) {
      failField("total", c.totalInvalid, "total");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/orders/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          inboxItemId,
          customer_name: name.trim() || null,
          phone: phone.trim() || null,
          address: address.trim() || null,
          items: items
            .filter((i) => i.name.trim())
            .map((i) => ({ name: i.name.trim(), quantity: i.quantity ?? 1, variant: i.variant?.trim() || null })),
          delivery_notes: notes.trim() || null,
          payment_hint: payment.trim() || null,
          total: totalNum,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(localizedError(data.error, res.status, locale));
        return;
      }
      router.push("/orders");
    } catch {
      setError(t.connectionError);
    } finally {
      setBusy(false);
    }
  }

  const inputCls = "w-full rounded-xl border border-border bg-card p-3 text-lg";
  const itemInputCls = "rounded-lg border border-border bg-card p-2";

  return (
    <form onSubmit={handleConfirm} className="flex w-full max-w-xl flex-col gap-4" noValidate>
      {extractionSource === "manual" && (
        <p className={noticeCls}>{c.manualNotice}</p>
      )}
      {highlightedFields.length > 0 && (
        <p className={noticeCls}>
          {c.highlightedPre} {highlightedFields.map((f) => FIELD_LABELS[f] ?? f).join(locale === "ar" ? "، " : ", ")}
        </p>
      )}

      <label htmlFor="customer-name" className="flex flex-col gap-1">
        {c.customerName}
        <input
          id="customer-name"
          name="customer_name"
          autoComplete="name"
          className={`${inputCls} ${hl("customer_name")}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="flex flex-col gap-1">
        <label htmlFor="phone">{c.phone}</label>
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          dir="ltr"
          aria-invalid={fieldErrors.phone ? true : undefined}
          aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
          className={`${inputCls} ${hl("phone")}`}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        {fieldErrors.phone && (
          <p id="phone-error" className={fieldErrorCls}>
            {fieldErrors.phone}
          </p>
        )}
      </div>
      <label htmlFor="address" className="flex flex-col gap-1">
        {c.address}
        <textarea
          id="address"
          name="address"
          autoComplete="street-address"
          className={`${inputCls} ${hl("address")}`}
          rows={2}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
      </label>

      <fieldset className={`flex flex-col gap-2 rounded-xl border border-border p-3 ${hl("items")}`}>
        <legend className="px-1 font-semibold">{c.itemsLegend}</legend>
        {items.map((item, i) => (
          <div key={i} className="flex flex-wrap items-start gap-2">
            <input
              id={`item-name-${i}`}
              name={`item_name_${i}`}
              aria-label={`${c.itemNameAria} ${i + 1}`}
              className={`${itemInputCls} min-w-0 basis-full text-base sm:flex-1 sm:basis-auto`}
              placeholder={c.itemNamePlaceholder}
              value={item.name}
              onChange={(e) => updateItem(i, { name: e.target.value })}
            />
            <input
              id={`item-quantity-${i}`}
              name={`item_quantity_${i}`}
              aria-label={`${c.itemQuantityAria} ${i + 1}`}
              className={`${itemInputCls} w-20 shrink-0 text-base`}
              type="number"
              inputMode="numeric"
              min={1}
              aria-invalid={fieldErrors.quantity ? true : undefined}
              aria-describedby={fieldErrors.quantity ? "quantity-error" : undefined}
              value={item.quantity ?? 1}
              onChange={(e) => updateItem(i, { quantity: Number(e.target.value) })}
            />
            <input
              id={`item-variant-${i}`}
              name={`item_variant_${i}`}
              aria-label={`${c.itemVariantAria} ${i + 1}`}
              className={`${itemInputCls} min-w-24 flex-1 text-base sm:w-32 sm:flex-none`}
              placeholder={c.itemVariantPlaceholder}
              value={item.variant ?? ""}
              onChange={(e) => updateItem(i, { variant: e.target.value })}
            />
            <button
              type="button"
              aria-label={`${c.deleteItemAria} ${i + 1}: ${item.name || t.unnamed}`}
              className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-lg text-lg text-red-700 transition-colors duration-150 hover:bg-red-50 motion-reduce:transition-none dark:text-red-300 dark:hover:bg-red-950"
              onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}
            >
              <span aria-hidden="true">✕</span>
            </button>
          </div>
        ))}
        {fieldErrors.quantity && (
          <p id="quantity-error" className={fieldErrorCls}>
            {fieldErrors.quantity}
          </p>
        )}
        <button
          type="button"
          className="inline-flex min-h-11 items-center self-start rounded-full border-2 border-accent px-4 py-2 font-semibold text-accent transition-colors duration-150 hover:bg-muted motion-reduce:transition-none"
          onClick={() => setItems((prev) => [...prev, { name: "", quantity: 1, variant: null }])}
        >
          {c.addProduct}
        </button>
      </fieldset>

      <label htmlFor="delivery-notes" className="flex flex-col gap-1">
        {c.deliveryNotes}
        <input
          id="delivery-notes"
          name="delivery_notes"
          className={`${inputCls} ${hl("delivery_notes")}`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>
      <label htmlFor="payment-hint" className="flex flex-col gap-1">
        {c.paymentHint}
        <input
          id="payment-hint"
          name="payment_hint"
          className={`${inputCls} ${hl("payment_hint")}`}
          value={payment}
          onChange={(e) => setPayment(e.target.value)}
        />
      </label>
      <div className="flex flex-col gap-1">
        <label htmlFor="total">{c.total}</label>
        <input
          id="total"
          name="total"
          type="text"
          inputMode="decimal"
          dir="ltr"
          aria-invalid={fieldErrors.total ? true : undefined}
          aria-describedby={fieldErrors.total ? "total-error" : undefined}
          className={inputCls}
          value={total}
          onChange={(e) => setTotal(e.target.value)}
        />
        {fieldErrors.total && (
          <p id="total-error" className={fieldErrorCls}>
            {fieldErrors.total}
          </p>
        )}
      </div>

      {rawText && (
        <details className="rounded-xl border border-border bg-card p-3">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{c.originalText}</summary>
          <p className="mt-2 whitespace-pre-wrap break-words">{rawText}</p>
        </details>
      )}

      {/* Server failures only: client-side failures are the inline field
          errors above (associated via aria-describedby + focused), so
          showing both would announce the same message twice. */}
      {error && Object.keys(fieldErrors).length === 0 && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}

      {/* Sticky confirm bar on small screens: the form is long, and the
          primary action should never be a full scroll away. Clears the
          fixed bottom nav; static again at lg where that nav hides. */}
      <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 -mx-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur-sm lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-8 py-3 text-lg font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50 motion-reduce:transition-none sm:w-auto"
        >
          {busy ? c.saving : c.confirmOrder}
        </button>
      </div>
    </form>
  );
}
