"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { arabicError } from "@/lib/error-messages";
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

const FIELD_LABELS: Record<string, string> = {
  customer_name: "اسم العميل",
  phone: "رقم الهاتف",
  address: "العنوان",
  items: "المنتجات",
  delivery_notes: "ملاحظات التوصيل",
  payment_hint: "طريقة الدفع",
};

export default function ReviewForm({
  inboxItemId,
  draft,
  highlightedFields,
  extractionSource,
  rawText,
}: {
  inboxItemId: string;
  draft: DraftView;
  highlightedFields: string[];
  extractionSource: "gemini" | "manual";
  rawText: string | null;
}) {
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

  const hl = (field: string) =>
    highlightedFields.includes(field) ? "ring-2 ring-amber-500 bg-amber-50 dark:bg-amber-950" : "";

  function updateItem(i: number, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // Client-side checks first: Arabic reasons beat a cryptic server 400.
    if (phone.trim() && !normalizePhoneE164(phone)) {
      setError(arabicError("invalid_phone"));
      return;
    }
    if (items.some((i) => i.name.trim() && (!Number.isInteger(i.quantity) || (i.quantity ?? 0) < 1))) {
      setError("كمية المنتج يجب أن تكون رقماً صحيحاً أكبر من صفر.");
      return;
    }
    const totalNum = total.trim() ? Number(total) : null;
    if (totalNum != null && (!Number.isFinite(totalNum) || totalNum < 0)) {
      setError("الإجمالي يجب أن يكون رقماً صحيحاً (جنيه).");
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
        setError(arabicError(data.error, res.status));
        return;
      }
      router.push("/orders");
    } catch {
      setError("تعذّر الاتصال بالخادم");
    } finally {
      setBusy(false);
    }
  }

  const inputCls = "w-full rounded-xl border p-3 text-lg";

  return (
    <form onSubmit={handleConfirm} className="flex w-full max-w-xl flex-col gap-4">
      {extractionSource === "manual" && (
        <p className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950">
          تعذّر الاستخراج التلقائي — املأ الطلب يدوياً بالأسفل.
        </p>
      )}
      {highlightedFields.length > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950">
          الحقول المظللة تحتاج مراجعة: {highlightedFields.map((f) => FIELD_LABELS[f] ?? f).join("، ")}
        </p>
      )}

      <label className="flex flex-col gap-1">
        اسم العميل
        <input className={`${inputCls} ${hl("customer_name")}`} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">
        رقم الهاتف
        <input className={`${inputCls} ${hl("phone")}`} dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">
        العنوان
        <textarea className={`${inputCls} ${hl("address")}`} rows={2} value={address} onChange={(e) => setAddress(e.target.value)} />
      </label>

      <fieldset className={`flex flex-col gap-2 rounded-xl border p-3 ${hl("items")}`}>
        <legend className="px-1 font-semibold">المنتجات</legend>
        {items.map((item, i) => (
          <div key={i} className="flex gap-2">
            <input
              className="flex-1 rounded-lg border p-2"
              placeholder="اسم المنتج"
              value={item.name}
              onChange={(e) => updateItem(i, { name: e.target.value })}
            />
            <input
              className="w-20 rounded-lg border p-2"
              type="number"
              min={1}
              aria-label="الكمية"
              value={item.quantity ?? 1}
              onChange={(e) => updateItem(i, { quantity: Number(e.target.value) })}
            />
            <input
              className="w-32 rounded-lg border p-2"
              placeholder="المقاس/اللون"
              value={item.variant ?? ""}
              onChange={(e) => updateItem(i, { variant: e.target.value })}
            />
            <button
              type="button"
              aria-label="حذف المنتج"
              className="px-2 text-red-600"
              onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}
            >
              ✕
            </button>
          </div>
        ))}
        <button
          type="button"
          className="self-start rounded-full border px-4 py-2"
          onClick={() => setItems((prev) => [...prev, { name: "", quantity: 1, variant: null }])}
        >
          + منتج آخر
        </button>
      </fieldset>

      <label className="flex flex-col gap-1">
        ملاحظات التوصيل
        <input className={`${inputCls} ${hl("delivery_notes")}`} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">
        طريقة الدفع (مثلاً: كاش عند الاستلام)
        <input className={`${inputCls} ${hl("payment_hint")}`} value={payment} onChange={(e) => setPayment(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">
        الإجمالي (ج.م) — اختياري
        <input className={inputCls} dir="ltr" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
      </label>

      {rawText && (
        <details className="rounded-xl border p-3">
          <summary className="cursor-pointer font-semibold">النص الأصلي</summary>
          <p className="mt-2 whitespace-pre-wrap">{rawText}</p>
        </details>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white disabled:opacity-50"
      >
        {busy ? "جارٍ الحفظ…" : "تأكيد الطلب"}
      </button>
    </form>
  );
}
