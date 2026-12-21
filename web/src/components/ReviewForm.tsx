"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { localizedError } from "@/lib/error-messages";
import { matchCatalogProduct, type CatalogProductLike } from "@/lib/catalog";
import { normalizePaymentMethodCode } from "@/lib/data/schemas";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatMoneyEGP } from "@/lib/format";
import { normalizePhoneE164, toWesternDigits } from "@/lib/phone";
import { MissingIcon } from "./icons";
import { errorNoticeCls, primaryCtaCls, warnNoticeCls } from "./ui";

export interface DraftItem {
  name: string;
  quantity: number | null;
  variant: string | null;
  unit_price?: number | null;
}

export interface DraftView {
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  items: DraftItem[];
  delivery_notes: string | null;
  payment_hint: string | null;
}

interface FormItem {
  name: string;
  quantity: number | null;
  variant: string;
  unit_price: string;
}

type FieldErrors = Partial<Record<"phone" | "quantity" | "deliveryFee", string>>;

const noticeCls = warnNoticeCls;
const fieldErrorCls = "text-sm font-medium text-danger";

/** Parse an optional non-negative money field (Arabic digits allowed). Empty
 *  means 0; anything negative/non-numeric is invalid. */
function parseMoneyInput(raw: string): { ok: true; value: number } | { ok: false } {
  const t = (toWesternDigits(raw.trim()) ?? "").replace(/[٫]/g, ".");
  if (!t) return { ok: true, value: 0 };
  if (!/^\d+(?:\.\d+)?$/.test(t)) return { ok: false };
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? { ok: true, value: n } : { ok: false };
}

export default function ReviewForm({
  captureId,
  draft,
  products,
  highlightedFields,
  confidence,
  extractionSource,
  rawText,
  locale,
  t,
}: {
  captureId: string;
  draft: DraftView;
  products: CatalogProductLike[];
  highlightedFields: string[];
  confidence?: Record<string, number>;
  extractionSource: "gemini" | "manual";
  rawText: string | null;
  locale: Locale;
  t: Pick<Dictionary, "reviewForm" | "connectionError" | "unnamed">;
}) {
  const c = t.reviewForm;
  const FIELD_LABELS = c.fields;
  const router = useRouter();
  const [name, setName] = useState(draft.customer_name ?? "");
  const [phone, setPhone] = useState(draft.phone ?? "");
  const [address, setAddress] = useState(draft.address ?? "");
  const [notes, setNotes] = useState(draft.delivery_notes ?? "");
  const [payment, setPayment] = useState(draft.payment_hint ?? "");
  // Everything the extractor found is prefilled, including the method select;
  // only fields it could not read are left for the owner to complete.
  const [paymentCode, setPaymentCode] = useState<string>(() =>
    normalizePaymentMethodCode(draft.payment_hint),
  );
  const [deliveryDate, setDeliveryDate] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("");
  const [items, setItems] = useState<FormItem[]>(
    draft.items.length > 0
      ? draft.items.map((i) => ({
          name: i.name ?? "",
          quantity: i.quantity ?? 1,
          variant: i.variant ?? "",
          unit_price: i.unit_price != null ? String(i.unit_price) : "",
        }))
      : [{ name: "", quantity: 1, variant: "", unit_price: "" }],
  );
  const [busy, setBusy] = useState<"confirm" | "discard" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [priceError, setPriceError] = useState<{ index: number; message: string } | null>(null);
  const [badQtyIndex, setBadQtyIndex] = useState<number | null>(null);

  const confOf = (field: string) => confidence?.[field];
  const isLow = (field: string) => {
    const v = confOf(field);
    return (v != null && v < 0.7) || highlightedFields.includes(field);
  };
  const hl = (field: string) => (isLow(field) ? "ring-2 ring-warn bg-warn-soft" : "");

  function confidenceBadge(field: string) {
    const v = confOf(field);
    if (v == null || !Number.isFinite(v)) return null;
    const pct = Math.round(v * 100);
    const low = v < 0.7;
    return (
      <span
        key={field}
        className={`ms-2 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
          low ? "bg-warn-soft text-warn" : "bg-accent-soft text-accent"
        }`}
        title={`${c.confidence}: ${pct}%`}
      >
        {c.confidence} {pct}%
        <span className="sr-only">{low ? ` — ${c.lowConfidence}` : ` — ${c.highConfidence}`}</span>
      </span>
    );
  }
  const hlDesc = (field: string) =>
    highlightedFields.includes(field) ? "review-highlight-note" : undefined;

  function updateItem(i: number, patch: Partial<FormItem>) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  /** On leaving the name field, fill an empty price from the catalog. */
  function matchPriceOnBlur(i: number) {
    setItems((prev) =>
      prev.map((it, idx) => {
        if (idx !== i || it.unit_price.trim()) return it;
        const match = matchCatalogProduct(it.name, products);
        return match ? { ...it, unit_price: String(match.product.price) } : it;
      }),
    );
  }

  function failField(field: keyof FieldErrors, message: string, focusId: string) {
    setError(message);
    setFieldErrors({ [field]: message });
    document.getElementById(focusId)?.focus();
  }

  const itemsSubtotal = items.reduce((sum, item) => {
    if (!item.name.trim()) return sum;
    const price = parseMoneyInput(item.unit_price);
    const qty = item.quantity ?? 0;
    if (!price.ok || !Number.isInteger(qty) || qty < 1) return sum;
    return sum + price.value * qty;
  }, 0);
  const liveDeliveryFee = parseMoneyInput(deliveryFee);
  const computedTotal = itemsSubtotal + (liveDeliveryFee.ok ? liveDeliveryFee.value : 0);

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setFieldErrors({});
    setPriceError(null);
    setBadQtyIndex(null);
    // Client-side checks first: Arabic reasons beat a cryptic server 400.
    // Each failure names its field inline and moves focus to it.
    if (phone.trim() && !normalizePhoneE164(phone)) {
      failField("phone", localizedError("invalid_phone", undefined, locale), "phone");
      return;
    }
    const activeItems = items.filter((i) => i.name.trim());
    const firstBadIndex = activeItems.findIndex(
      (i) => !Number.isInteger(i.quantity) || (i.quantity ?? 0) < 1,
    );
    if (firstBadIndex >= 0) {
      const originalIndex = items.findIndex((i) => i === activeItems[firstBadIndex]);
      setBadQtyIndex(originalIndex);
      failField("quantity", c.quantityInvalid, `item-quantity-${originalIndex}`);
      return;
    }
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.name.trim()) continue;
      const price = parseMoneyInput(item.unit_price);
      if (!price.ok) {
        setPriceError({ index: i, message: c.priceInvalid });
        setError(c.priceInvalid);
        document.getElementById(`item-unit-price-${i}`)?.focus();
        return;
      }
    }
    const fee = parseMoneyInput(deliveryFee);
    if (!fee.ok) {
      failField("deliveryFee", c.deliveryFeeInvalid, "delivery-fee");
      return;
    }

    const payloadItems = items
      .filter((i) => i.name.trim())
      .map((i) => {
        const price = parseMoneyInput(i.unit_price);
        return {
          name: i.name.trim(),
          quantity: i.quantity ?? 1,
          variant: i.variant.trim() || null,
          unit_price: price.ok ? price.value : 0,
        };
      });

    setBusy("confirm");
    try {
      const res = await fetch("/api/orders/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          captureId,
          customer_name: name.trim() || null,
          phone: phone.trim() || null,
          address: address.trim() || null,
          items: payloadItems,
          delivery_fee: fee.value,
          delivery_notes: notes.trim() || null,
          payment_hint: payment.trim() || null,
          payment_method_code: paymentCode || null,
          delivery_date: deliveryDate ? deliveryDate : null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(localizedError(data.error, res.status, locale));
        return;
      }
      toast.success(c.confirmedToast, {
        duration: 10000,
        action: {
          label: c.undo,
          onClick: () => {
            void (async () => {
              const undoRes = await fetch(`/api/captures/${captureId}`, {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "unconfirm" }),
              }).catch(() => null);
              if (undoRes?.ok) {
                router.push(`/inbox/${captureId}/review`);
                router.refresh();
              }
            })();
          },
        },
      });
      router.push("/orders");
      router.refresh();
    } catch {
      setError(t.connectionError);
    } finally {
      setBusy(null);
    }
  }

  async function handleDiscard() {
    if (busy) return;
    setBusy("discard");
    setError(null);
    setFieldErrors({});
    setPriceError(null);
    try {
      const res = await fetch(`/api/captures/${captureId}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(localizedError(data.error, res.status, locale));
        return;
      }
      toast.success(c.discardedToast, {
        duration: 10000,
        action: {
          label: c.undo,
          onClick: () => {
            void (async () => {
              const undoRes = await fetch(`/api/captures/${captureId}`, {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "restore" }),
              }).catch(() => null);
              if (undoRes?.ok) router.refresh();
            })();
          },
        },
      });
      router.push("/inbox");
      router.refresh();
    } catch {
      setError(t.connectionError);
    } finally {
      setBusy(null);
    }
  }

  const inputCls =
    "w-full rounded-xl border border-border bg-card p-3 text-lg transition-colors duration-150 focus:border-accent";
  const itemInputCls =
    "min-h-11 rounded-xl border border-border bg-card p-2 transition-colors duration-150 focus:border-accent";
  const labelCls = "text-sm font-bold";
  const hasFieldError =
    Boolean(fieldErrors.phone) ||
    Boolean(fieldErrors.quantity) ||
    Boolean(fieldErrors.deliveryFee) ||
    Boolean(priceError);

  return (
    <form
      onSubmit={handleConfirm}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.requestSubmit();
        }
      }}
      className="flex w-full max-w-xl flex-col gap-4"
      noValidate
    >
      {extractionSource === "manual" && (
        <p className={noticeCls}>{c.manualNotice}</p>
      )}
      {highlightedFields.length > 0 && (
        <p id="review-highlight-note" className={noticeCls}>
          {c.highlightedPre} {highlightedFields.map((f) => FIELD_LABELS[f] ?? f).join(locale === "ar" ? "، " : ", ")}
        </p>
      )}

      <label htmlFor="customer-name" className={`flex flex-col gap-1.5 ${labelCls}`}>
        <span className="flex items-center">
          {c.customerName}
          {confidenceBadge("customer_name")}
        </span>
        <input
          id="customer-name"
          name="customer_name"
          autoComplete="name"
          aria-describedby={hlDesc("customer_name")}
          className={`${inputCls} ${hl("customer_name")}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="phone" className={labelCls}>
          {c.phone}
          {confidenceBadge("phone")}
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          dir="ltr"
          aria-invalid={fieldErrors.phone ? true : undefined}
          aria-describedby={
            [hlDesc("phone"), fieldErrors.phone ? "phone-error" : undefined]
              .filter(Boolean)
              .join(" ") || undefined
          }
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
      <label htmlFor="address" className={`flex flex-col gap-1.5 ${labelCls}`}>
        <span className="flex items-center">
          {c.address}
          {confidenceBadge("address")}
        </span>
        <textarea
          id="address"
          name="address"
          autoComplete="street-address"
          aria-describedby={hlDesc("address")}
          className={`${inputCls} ${hl("address")}`}
          rows={2}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
      </label>

      <fieldset aria-describedby={hlDesc("items")} className={`flex flex-col gap-2 rounded-xl border border-border p-3 ${hl("items")}`}>
        <legend className="px-1 font-semibold">
          {c.itemsLegend}
          {confidenceBadge("items")}
        </legend>
        <Link
          href="/products"
          className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          {c.manageCatalog}
        </Link>
        {items.map((item, i) => {
          const catalogMatch = matchCatalogProduct(item.name, products);
          return (
          <div key={i} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-start gap-2">
              <input
                id={`item-name-${i}`}
                name={`item_name_${i}`}
                aria-label={`${c.itemNameAria} ${i + 1}`}
                className={`${itemInputCls} min-w-0 basis-full text-base sm:flex-1 sm:basis-auto`}
                placeholder={c.itemNamePlaceholder}
                value={item.name}
                onChange={(e) => updateItem(i, { name: e.target.value })}
                onBlur={() => matchPriceOnBlur(i)}
              />
              <input
                id={`item-quantity-${i}`}
                name={`item_quantity_${i}`}
                aria-label={`${c.itemQuantityAria} ${i + 1}`}
                className={`${itemInputCls} w-20 shrink-0 text-base`}
                type="number"
                inputMode="numeric"
                min={1}
                aria-invalid={badQtyIndex === i ? true : undefined}
                aria-describedby={badQtyIndex === i ? "quantity-error" : undefined}
                value={item.quantity ?? 1}
                onChange={(e) => updateItem(i, { quantity: Number(e.target.value) })}
              />
              <input
                id={`item-variant-${i}`}
                name={`item_variant_${i}`}
                aria-label={`${c.itemVariantAria} ${i + 1}`}
                className={`${itemInputCls} min-w-24 flex-1 text-base sm:w-32 sm:flex-none`}
                placeholder={c.itemVariantPlaceholder}
                value={item.variant}
                onChange={(e) => updateItem(i, { variant: e.target.value })}
              />
              <input
                id={`item-unit-price-${i}`}
                name={`item_unit_price_${i}`}
                type="text"
                inputMode="decimal"
                dir="ltr"
                aria-label={`${c.itemUnitPriceAria} ${i + 1}`}
                aria-invalid={priceError?.index === i ? true : undefined}
                aria-describedby={priceError?.index === i ? `item-price-error-${i}` : undefined}
                className={`${itemInputCls} w-24 shrink-0 text-base`}
                placeholder={c.itemUnitPricePlaceholder}
                value={item.unit_price}
                onChange={(e) => {
                  updateItem(i, { unit_price: e.target.value });
                  if (priceError?.index === i) setPriceError(null);
                }}
              />
              <button
                type="button"
                aria-label={`${c.deleteItemAria} ${i + 1}: ${item.name || t.unnamed}`}
                className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full text-danger transition-colors duration-150 hover:bg-danger-soft motion-reduce:transition-none"
                onClick={() => {
                  setItems((prev) => prev.filter((_, idx) => idx !== i));
                  setPriceError(null);
                }}
              >
                <MissingIcon className="size-5" />
              </button>
            </div>
            {catalogMatch && (
              <p className="text-xs font-medium text-accent">
                {c.catalogMatch}: {catalogMatch.product.name} ·{" "}
                {formatMoneyEGP(catalogMatch.product.price, locale)}
              </p>
            )}
            {priceError?.index === i && (
              <p id={`item-price-error-${i}`} className={fieldErrorCls}>
                {priceError.message}
              </p>
            )}
          </div>
          );
        })}
        {fieldErrors.quantity && (
          <p id="quantity-error" className={fieldErrorCls}>
            {fieldErrors.quantity}
          </p>
        )}
        <button
          type="button"
          className="inline-flex min-h-11 items-center self-start rounded-full border-2 border-accent px-4 py-2 font-semibold text-accent transition-colors duration-150 hover:bg-muted motion-reduce:transition-none"
          onClick={() => setItems((prev) => [...prev, { name: "", quantity: 1, variant: "", unit_price: "" }])}
        >
          {c.addProduct}
        </button>
      </fieldset>

      <label htmlFor="delivery-notes" className={`flex flex-col gap-1.5 ${labelCls}`}>
        <span className="flex items-center">
          {c.deliveryNotes}
          {confidenceBadge("delivery_notes")}
        </span>
        <input
          id="delivery-notes"
          name="delivery_notes"
          aria-describedby={hlDesc("delivery_notes")}
          className={`${inputCls} ${hl("delivery_notes")}`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>
      <label htmlFor="payment-hint" className={`flex flex-col gap-1.5 ${labelCls}`}>
        <span className="flex items-center">
          {c.paymentHint}
          {confidenceBadge("payment_hint")}
        </span>
        <input
          id="payment-hint"
          name="payment_hint"
          aria-describedby={hlDesc("payment_hint")}
          className={`${inputCls} ${hl("payment_hint")}`}
          value={payment}
          onChange={(e) => setPayment(e.target.value)}
        />
      </label>
      <label htmlFor="payment-code" className={`flex flex-col gap-1.5 ${labelCls}`}>
        {c.paymentCode}
        <select
          id="payment-code"
          name="payment_method_code"
          value={paymentCode}
          onChange={(e) => setPaymentCode(e.target.value)}
          className={`${inputCls} min-h-11 cursor-pointer`}
        >
          <option value="cod">{c.cod}</option>
          <option value="cash">{c.cash}</option>
          <option value="transfer">{c.transfer}</option>
          <option value="wallet">{c.wallet}</option>
          <option value="other">{c.other}</option>
        </select>
      </label>
      <label htmlFor="delivery-date" className={`flex flex-col gap-1.5 ${labelCls}`}>
        {c.deliveryDate}
        <input
          id="delivery-date"
          name="delivery_date"
          type="date"
          value={deliveryDate}
          onChange={(e) => setDeliveryDate(e.target.value)}
          className={inputCls}
        />
      </label>
      <p className="text-xs text-muted-foreground">{c.confirmShortcut}</p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="delivery-fee" className={labelCls}>{c.deliveryFee}</label>
        <input
          id="delivery-fee"
          name="delivery_fee"
          type="text"
          inputMode="decimal"
          dir="ltr"
          aria-invalid={fieldErrors.deliveryFee ? true : undefined}
          aria-describedby={fieldErrors.deliveryFee ? "delivery-fee-error" : undefined}
          className={inputCls}
          value={deliveryFee}
          onChange={(e) => setDeliveryFee(e.target.value)}
        />
        {fieldErrors.deliveryFee && (
          <p id="delivery-fee-error" className={fieldErrorCls}>
            {fieldErrors.deliveryFee}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <span className="text-sm font-semibold text-muted-foreground">{c.computedTotal}</span>
        <span className="text-lg font-bold tabular-nums text-accent">{formatMoneyEGP(computedTotal, locale)}</span>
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
      {error && !hasFieldError && (
        <p role="alert" className={errorNoticeCls}>
          {error}
        </p>
      )}

      {/* Sticky confirm bar on small screens: the form is long, and the
          primary action should never be a full scroll away. Clears the
          fixed bottom nav; static again at lg where that nav hides. */}
      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 -mx-4 border-t border-border bg-background px-4 py-3 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy !== null}
            aria-busy={busy === "confirm" || undefined}
            className={`${primaryCtaCls} flex-1 text-lg shadow-lift disabled:opacity-50 sm:flex-none`}
          >
            {busy === "confirm" ? c.saving : c.confirmOrder}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            aria-busy={busy === "discard" || undefined}
            onClick={() => void handleDiscard()}
            className="inline-flex min-h-12 items-center justify-center rounded-full border-2 border-danger px-5 py-2 font-semibold text-danger transition-colors duration-150 hover:bg-danger-soft disabled:opacity-50 motion-reduce:transition-none"
          >
            {busy === "discard" ? c.discarding : c.discardDraft}
          </button>
        </div>
      </div>
    </form>
  );
}
