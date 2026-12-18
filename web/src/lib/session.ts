import { auth } from "@clerk/nextjs/server";
import { createServiceClient } from "./supabase";

export type SessionBusiness =
  | { ok: true; userId: string; businessId: string; role: string }
  | { ok: false; status: 401 | 403 | 503; error: string };

/**
 * Resolve the caller's Business from the Clerk session (never client input).
 * Keyless-safe: returns 503 stubs until Clerk + Supabase are configured.
 */
export async function getSessionBusiness(): Promise<SessionBusiness> {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return { ok: false, status: 503, error: "auth_not_configured" };
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return { ok: false, status: 503, error: "supabase_not_configured" };
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    // Publishable/anon key alone cannot drive server-side RLS-bypassing
    // queries; add SUPABASE_SERVICE_ROLE_KEY to .env.local (dashboard ->
    // Settings -> API). Until then pages show the config notice.
    return { ok: false, status: 503, error: "supabase_not_configured" };
  }
  const { userId } = await auth();
  if (!userId) return { ok: false, status: 401, error: "unauthorized" };

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("members")
    .select("business_id, role")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error || !data) return { ok: false, status: 403, error: "no_business" };

  return { ok: true, userId, businessId: data.business_id as string, role: data.role as string };
}
