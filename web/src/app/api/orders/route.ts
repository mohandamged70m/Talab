import { NextResponse } from "next/server";
import { getSessionBusiness } from "@/lib/session";
import { createServiceClient } from "@/lib/supabase";
import { OrderStatusSchema } from "@/lib/orders";
import { searchCustomerIds } from "@/lib/customers";

const ORDER_SELECT =
  "id, status, address, total, payment_method, notes, created_at, customer:customers(id, name, phone_e164), items:order_items(name, quantity, variant)";

/** GET /api/orders?status=&q= — board data (ticket 04). `q` resolves to
 *  matching customers server-side BEFORE the 200-row limit. */
export async function GET(req: Request) {
  const session = await getSessionBusiness();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const { searchParams } = new URL(req.url);
  const statusParam = searchParams.get("status");
  const status = statusParam ? OrderStatusSchema.safeParse(statusParam) : null;
  if (status && !status.success) {
    return NextResponse.json({ error: "invalid_status" }, { status: 400 });
  }
  const q = (searchParams.get("q") ?? "").trim();

  const supabase = createServiceClient();
  let query = supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("business_id", session.businessId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (status?.success) query = query.eq("status", status.data);
  if (q) {
    const ids = await searchCustomerIds(supabase, session.businessId, q);
    query = query.in("customer_id", ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"]);
  }

  const { data, error } = await query;
  if (error) {
    console.error("orders list failed", error);
    return NextResponse.json({ error: "orders_failed" }, { status: 500 });
  }

  const { count: staleDrafts } = await supabase
    .from("inbox_items")
    .select("id", { count: "exact", head: true })
    .eq("business_id", session.businessId)
    .eq("status", "draft");

  return NextResponse.json({ orders: data ?? [], staleDrafts: staleDrafts ?? 0 });
}
