import { NextResponse } from "next/server";
import { getSessionSeller } from "@/lib/session";
import { OrderStatusSchema } from "@/lib/data/schemas";
import { listOrdersForExport } from "@/lib/data/queries";
import { getDictionary, getLocale } from "@/lib/i18n";

const HEADERS: Record<string, string[]> = {
  ar: ["التاريخ", "الحالة", "العميل", "الهاتف", "المنتجات", "الإجمالي (ج.م)", "العنوان", "طريقة الدفع", "ملاحظات"],
  en: ["Date", "Status", "Customer", "Phone", "Items", "Total (EGP)", "Address", "Payment method", "Notes"],
};

/** CSV cell: quote-escape, and neutralize spreadsheet formula injection. */
function cell(value: string | number | null | undefined): string {
  if (value == null) return "";
  let s = String(value);
  if (/^[=+\-@|]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** GET /api/orders/export?status= — CSV download (BOM so Excel reads Arabic).
 *  Total comes from `order_totals`, address from the linked customer. */
export async function GET(req: Request) {
  const locale = await getLocale();
  const STATUS_LABELS: Record<string, string> = getDictionary(locale).statuses;
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const statusParam = new URL(req.url).searchParams.get("status");
  const status = statusParam ? OrderStatusSchema.safeParse(statusParam) : null;
  if (status && !status.success) {
    return NextResponse.json({ error: "invalid_status" }, { status: 400 });
  }

  let orders;
  try {
    orders = await listOrdersForExport(session.sellerId, {
      status: status?.success ? status.data : undefined,
    });
  } catch (e) {
    console.error("orders export failed", e);
    return NextResponse.json({ error: "export_failed" }, { status: 500 });
  }

  const header = HEADERS[locale];
  const lines = [header.map(cell).join(",")];
  for (const o of orders) {
    const items = o.items
      .map((i) => `${i.name} × ${i.quantity}${i.variant ? ` (${i.variant})` : ""}`)
      .join(locale === "ar" ? "؛ " : "; ");
    const cells: Array<string | number | null | undefined> = [
      new Date(o.created_at).toISOString(),
      STATUS_LABELS[o.status] ?? o.status,
      o.customer?.name ?? "",
      o.customer?.phone_e164 ?? "",
      items,
      o.total,
      o.customer?.default_address ?? "",
      o.payment_method,
      o.notes,
    ];
    lines.push(cells.map(cell).join(","));
  }

  return new NextResponse(`\uFEFF${lines.join("\r\n")}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="talab-orders.csv"`,
    },
  });
}
