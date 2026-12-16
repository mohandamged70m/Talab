import { NextResponse } from "next/server";
import { getSessionBusiness } from "@/lib/session";
import { createServiceClient } from "@/lib/supabase";
import { escapeSearchTerm, phoneSearchDigits } from "@/lib/phone";

/** GET /api/customers?q= — list with order count + total spent (ticket 05). */
export async function GET(req: Request) {
  const session = await getSessionBusiness();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();

  const supabase = createServiceClient();
  let query = supabase
    .from("customers")
    .select("id, name, phone_e164, default_address, created_at")
    .eq("business_id", session.businessId)
    .order("created_at", { ascending: false })
    .limit(200);
  const needle = escapeSearchTerm(q);
  if (needle) {
    const digits = phoneSearchDigits(needle);
    const terms = [`name.ilike.%${needle}%`];
    if (digits) terms.push(`phone_e164.ilike.%${digits}%`);
    query = query.or(terms.join(","));
  }

  const { data: customers, error } = await query;
  if (error) {
    console.error("customers list failed", error);
    return NextResponse.json({ error: "customers_failed" }, { status: 500 });
  }

  const byCustomer = new Map<string, { count: number; spent: number }>();
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data: orders } = await supabase
      .from("orders")
      .select("customer_id, total")
      .eq("business_id", session.businessId)
      .neq("status", "cancelled")
      .not("customer_id", "is", null)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    const rows = orders ?? [];
    for (const o of rows) {
      const key = o.customer_id as string;
      const agg = byCustomer.get(key) ?? { count: 0, spent: 0 };
      agg.count += 1;
      agg.spent += typeof o.total === "number" ? o.total : 0;
      byCustomer.set(key, agg);
    }
    if (rows.length < PAGE) break;
  }

  return NextResponse.json({
    customers: (customers ?? []).map((c) => ({
      ...c,
      orderCount: byCustomer.get(c.id as string)?.count ?? 0,
      totalSpent: byCustomer.get(c.id as string)?.spent ?? 0,
    })),
  });
}
