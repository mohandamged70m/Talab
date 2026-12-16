import { createServiceClient } from "./supabase";
import { cairoDayStartUtc } from "./dates";

export interface DailySummary {
  ordersToday: number;
  revenueToday: number;
  /** Orders with an entered total (MVP revenue counts these only, OQ9). */
  revenueOrdersCount: number;
  topItems: Array<{ name: string; quantity: number }>;
  repeatCustomers: Array<{ id: string; name: string | null; phone_e164?: string | null }>;
}

/** Daily Summary (ticket 08) shared by the page and /api/summary. "Today"
 *  is the Africa/Cairo calendar day, not UTC. Cancelled orders never count
 *  toward orders, revenue, top items, or repeat customers. */
export async function getDailySummary(businessId: string): Promise<DailySummary> {
  const supabase = createServiceClient();
  const dayStart = cairoDayStartUtc().toISOString();

  async function repeatCounts(): Promise<Map<string, number>> {
    // Paginated: PostgREST caps one response (~1000 rows), so a single
    // unbounded fetch would silently miss repeat customers at scale.
    const counts = new Map<string, number>();
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const { data: allOrders } = await supabase
        .from("orders")
        .select("customer_id")
        .eq("business_id", businessId)
        .neq("status", "cancelled")
        .not("customer_id", "is", null)
        .order("id", { ascending: true })
        .range(from, from + PAGE - 1);
      const rows = allOrders ?? [];
      for (const o of rows) {
        const cid = o.customer_id as string;
        counts.set(cid, (counts.get(cid) ?? 0) + 1);
      }
      if (rows.length < PAGE) break;
    }
    return counts;
  }

  const [todayOrdersResult, itemsResult, counts] = await Promise.all([
    supabase
      .from("orders")
      .select("id, total, customer_id")
      .eq("business_id", businessId)
      .neq("status", "cancelled")
      .gte("created_at", dayStart),
    supabase
      .from("order_items")
      .select("name, quantity, order:orders!inner(business_id, status, created_at)")
      .eq("order.business_id", businessId)
      .neq("order.status", "cancelled")
      .gte("order.created_at", dayStart),
    repeatCounts(),
  ]);

  const rows = todayOrdersResult.data ?? [];
  const revenueToday = rows.reduce(
    (sum, o) => sum + (typeof o.total === "number" ? o.total : 0),
    0,
  );
  const revenueOrdersCount = rows.filter((o) => typeof o.total === "number").length;

  const itemCounts = new Map<string, number>();
  for (const i of itemsResult.data ?? []) {
    const name = i.name as string;
    itemCounts.set(name, (itemCounts.get(name) ?? 0) + ((i.quantity as number) ?? 1));
  }
  const topItems = [...itemCounts.entries()]
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const repeatIds = [...counts.entries()]
    .filter(([, n]) => n > 1)
    .sort((a, b) => b[1] - a[1])
    .map(([cid]) => cid)
    .slice(0, 5);

  let repeatCustomers: DailySummary["repeatCustomers"] = [];
  if (repeatIds.length > 0) {
    const { data } = await supabase
      .from("customers")
      .select("id, name, phone_e164")
      .in("id", repeatIds);
    const byId = new Map((data ?? []).map((c) => [c.id as string, c]));
    // Preserve repeat-order ranking (.in does not guarantee order).
    repeatCustomers = repeatIds
      .map((id) => byId.get(id))
      .filter(Boolean) as DailySummary["repeatCustomers"];
  }

  return {
    ordersToday: rows.length,
    revenueToday,
    revenueOrdersCount,
    topItems,
    repeatCustomers,
  };
}
