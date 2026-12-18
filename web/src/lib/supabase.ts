import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Talab data access (ticket 01).
 *
 * Two modes, deliberately:
 *  - service-role client: server-only, bypasses RLS. The app MUST scope every
 *    query by the Seller taken from the authenticated Clerk session — never
 *    from client input (ADR-0003; v2 seller tenancy).
 *  - anon client + Clerk JWT: RLS-enforced access for when the Clerk
 *    "supabase" JWT template is passed as the Authorization bearer token.
 *    Policies key off `auth.jwt() ->> 'sub'` = Clerk user id -> sellers.clerk_user_id.
 */

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set (see web/.env.example).`);
  return v;
}

/** Publishable (new sb_publishable_*) or legacy anon key, whichever is set. */
export function supabaseAnonKey(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseAnonKey()),
  );
}

export function createServiceClient(): SupabaseClient {
  return createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
}

export function createAnonClient(clerkJwt?: string): SupabaseClient {
  return createClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    supabaseAnonKey() ?? requireEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    {
      auth: { persistSession: false },
      global: clerkJwt ? { headers: { Authorization: `Bearer ${clerkJwt}` } } : undefined,
    },
  );
}
