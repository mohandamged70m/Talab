/** WhatsApp confirmation links (ticket 05) — wa.me only, no paid API (ADR-0002). */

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
