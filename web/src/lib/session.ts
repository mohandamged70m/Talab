import { auth } from "@clerk/nextjs/server";
import { getSellerByClerkId } from "./data/queries";

export type SessionSeller =
  | { ok: true; userId: string; sellerId: string }
  | { ok: false; status: 401 | 403 | 503; error: string };

/**
 * Resolve the caller's Seller from the Clerk session (never client input).
 * One Seller row exists per Clerk user (v2 data model); a signed-in user who
 * has not completed setup gets `no_seller` and is sent to /setup.
 * Keyless-safe: returns 503 stubs until Clerk + Supabase are configured.
 */
export async function getSessionSeller(): Promise<SessionSeller> {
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

  try {
    const seller = await getSellerByClerkId(userId);
    if (!seller) return { ok: false, status: 403, error: "no_seller" };
    return { ok: true, userId, sellerId: seller.id };
  } catch (e) {
    console.error("seller lookup failed", e);
    return { ok: false, status: 503, error: "supabase_not_configured" };
  }
}
