import { NextResponse } from "next/server";
import { getSessionSeller } from "@/lib/session";
import { listCustomers } from "@/lib/data/queries";

/** GET /api/customers?q= — customers with stats from `customer_stats`. */
export async function GET(req: Request) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();

  try {
    const customers = await listCustomers(session.sellerId, { q: q || undefined });
    return NextResponse.json({
      customers: customers.map((c) => ({
        ...c,
        orderCount: c.orders_count,
        totalSpent: c.lifetime_value,
      })),
    });
  } catch (e) {
    console.error("customers list failed", e);
    return NextResponse.json({ error: "customers_failed" }, { status: 500 });
  }
}
