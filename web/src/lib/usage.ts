import { createServiceClient } from "./supabase";

export function monthKey(d = new Date()): string {
  // Quota resets at Cairo midnight, not UTC midnight.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
  }).format(d);
}

export function monthlyAiLimit(): number {
  const n = parseInt(process.env.TALAB_AI_MONTHLY_LIMIT ?? "1000", 10);
  return Number.isFinite(n) && n > 0 ? n : 1000;
}

/** Current AI call count for the business this month (0 if none). */
export async function getMonthlyAiCalls(businessId: string): Promise<number> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("usage_counters")
    .select("ai_calls")
    .eq("business_id", businessId)
    .eq("month", monthKey())
    .maybeSingle();
  return (data?.ai_calls as number | undefined) ?? 0;
}

export async function incrementUsage(
  businessId: string,
  patch: { aiCalls?: number; ordersCreated?: number },
): Promise<void> {
  const supabase = createServiceClient();
  const month = monthKey();
  // Atomic RPC (migration 20261215000002). Fall back to read-then-upsert
  // when the function is absent (DB not yet migrated) so capture never breaks.
  const { error: rpcError } = await supabase.rpc("increment_usage", {
    p_business_id: businessId,
    p_month: month,
    p_ai_calls: patch.aiCalls ?? 0,
    p_orders_created: patch.ordersCreated ?? 0,
  });
  if (!rpcError) return;

  const { data } = await supabase
    .from("usage_counters")
    .select("ai_calls, orders_created")
    .eq("business_id", businessId)
    .eq("month", month)
    .maybeSingle();
  const row = {
    business_id: businessId,
    month,
    ai_calls: (data?.ai_calls ?? 0) + (patch.aiCalls ?? 0),
    orders_created: (data?.orders_created ?? 0) + (patch.ordersCreated ?? 0),
  };
  await supabase.from("usage_counters").upsert(row, { onConflict: "business_id,month" });
}
