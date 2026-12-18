import { NextResponse } from "next/server";
import { getSessionBusiness } from "@/lib/session";
import { createServiceClient } from "@/lib/supabase";
import { OrderStatusSchema } from "@/lib/orders";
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

/** GET /api/orders/export?status= — CSV download (BOM so Excel reads Arabic). */
export async function GET(req: Request) {
  const locale = await getLocale();
  const STATUS_LABELS: Record<string, string> = getDictionary(locale).statuses;
  const session = await getSessionBusiness();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const statusParam = new URL(req.url).searchParams.get("status");
  const status = statusParam ? OrderStatusSchema.safeParse(statusParam) : null;
  if (status && !status.success) {
    return NextResponse.json({ error: "invalid_status" }, { status: 400 });
  }

  const supabase = createServiceClient();
  // Page through all rows: PostgREST caps a single response (~1000 rows),
  // so an export would otherwise silently drop older orders.
  const allOrders: Array<Record<string, unknown>> = [];
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    let query = supabase
      .from("orders")
      .select(
        "status, address, total, payment_method, notes, created_at, customer:customers(name, phone_e164), items:order_items(name, quantity, variant)",
      )
      .eq("business_id", session.businessId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE - 1);
    if (status?.success) query = query.eq("status", status.data);
    const { data, error } = await query;
    if (error) {
      console.error("orders export failed", error);
      return NextResponse.json({ error: "export_failed" }, { status: 500 });
    }
    const rows = (data ?? []) as unknown as Array<Record<string, unknown>>;
    allOrders.push(...rows);
    if (rows.length < PAGE) break;
  }

  const header = HEADERS[locale];
  const lines = [header.map(cell).join(",")];
  for (const o of allOrders) {
    const c = (o as { customer?: { name?: string | null; phone_e164?: string | null } | null }).customer;
    const items = ((o as { items?: Array<{ name: string; quantity: number | null; variant: string | null }> }).items ?? [])
      .map((i) => `${i.name} × ${i.quantity ?? 1}${i.variant ? ` (${i.variant})` : ""}`)
      .join(locale === "ar" ? "؛ " : "; ");
    const cells: Array<string | number | null | undefined> = [
      new Date(o.created_at as string).toISOString(),
      STATUS_LABELS[o.status as string] ?? (o.status as string | null),
      c?.name ?? "",
      c?.phone_e164 ?? "",
      items,
      o.total as number | null,
      o.address as string | null,
      o.payment_method as string | null,
      o.notes as string | null,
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
