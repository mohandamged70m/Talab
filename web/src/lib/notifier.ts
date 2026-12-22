/** WhatsApp message links (ticket 05) — wa.me only, no paid API (ADR-0002). */

export interface ConfirmationOrderView {
  customerName?: string | null;
  items: Array<{ name: string; quantity: number | null }>;
  total?: number | null;
  address?: string | null;
}

export function buildConfirmationMessage(order: ConfirmationOrderView): string {
  const lines = ["مرحباً بك في طلبك! تم استلام طلبك بنجاح ✅"];
  if (order.customerName) lines.push(`الاسم: ${order.customerName}`);
  if (order.items.length > 0) {
    lines.push("الطلب:");
    for (const i of order.items) lines.push(`- ${i.name} × ${i.quantity ?? 1}`);
  }
  if (order.total != null) lines.push(`الإجمالي: ${order.total} ج.م`);
  if (order.address) lines.push(`العنوان: ${order.address}`);
  lines.push("شكراً لتعاملك معنا!");
  return lines.join("\n");
}

/** phoneE164 like "+201012345678" -> https://wa.me/201012345678?text=... */
export function buildWhatsAppLink(phoneE164: string, message: string): string {
  const digits = phoneE164.replace(/[^\d]/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

// ------------------------------------------------------------- status templates

/** Editable per Seller in `sellers.message_templates` (jsonb). */
export const TEMPLATE_KEYS = ["confirmed", "shipped", "delivered"] as const;
export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

export const DEFAULT_MESSAGE_TEMPLATES: Record<TemplateKey, string> = {
  confirmed:
    "مرحباً {customer}، تم استلام طلبك بنجاح ✅\n{items}\nالإجمالي: {total} ج.م\nشكراً لتعاملك معنا!",
  shipped:
    "مرحباً {customer}، طلبك خرج للتوصيل 🚚\n{items}\nالإجمالي: {total} ج.م\nسنكلمك قبل الوصول إن شاء الله.",
  delivered:
    "مرحباً {customer}، تم توصيل طلبك ✅\nنتمنى تكون عجبتك! شكراً لطلبك من عندنا 🌸",
};

/** Merge stored jsonb with the defaults: unknown keys dropped, blanks ignored. */
export function parseMessageTemplates(raw: unknown): Record<TemplateKey, string> {
  const out = { ...DEFAULT_MESSAGE_TEMPLATES };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const record = raw as Record<string, unknown>;
  for (const key of TEMPLATE_KEYS) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) out[key] = value.slice(0, 2000);
  }
  return out;
}

export interface TemplateOrderView {
  customerName?: string | null;
  items: Array<{ name: string; quantity: number | null }>;
  total?: number | null;
  address?: string | null;
  orderShortId?: string | null;
}

/** Fill {customer} {items} {total} {address} {order}; unknown values become "". */
export function renderMessageTemplate(template: string, order: TemplateOrderView): string {
  const values: Record<string, string> = {
    customer: order.customerName ?? "",
    items: order.items.map((i) => `- ${i.name} × ${i.quantity ?? 1}`).join("\n"),
    total: order.total != null ? String(order.total) : "",
    address: order.address ?? "",
    order: order.orderShortId ?? "",
  };
  return template
    .replace(/\{(customer|items|total|address|order)\}/g, (_, key: string) => values[key] ?? "")
    // A typo like {custmer} must not reach the customer as literal braces.
    .replace(/\{[a-z_]+\}/gi, "")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

/** Which template fits the order's current status. */
export function templateKeyForStatus(status: string): TemplateKey {
  if (status === "shipped") return "shipped";
  if (status === "delivered") return "delivered";
  return "confirmed";
}
