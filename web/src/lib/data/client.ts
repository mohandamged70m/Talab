import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { createServiceClient } from "@/lib/supabase";

/** Typed service-role client for the v2 schema. Server-only.
 *
 *  The service role bypasses RLS, so every query in this data layer MUST scope
 *  by `seller_id` taken from the authenticated session (never from client
 *  input). `requireSellerId` makes an empty/missing seller id throw instead of
 *  silently reading every tenant. RLS is the second wall for anon/Clerk-JWT
 *  access (see migration 20261218000002_v2_sellers.sql). */
export type DbClient = SupabaseClient<Database>;

export function db(): DbClient {
  return createServiceClient() as unknown as DbClient;
}

export function requireSellerId(sellerId: string): string {
  if (typeof sellerId !== "string" || sellerId.trim().length === 0) {
    throw new Error("seller_id_required");
  }
  return sellerId;
}

/** Chunk ids so PostgREST `in.(...)` URLs stay short. */
export function chunk<T>(items: T[], size = 100): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
