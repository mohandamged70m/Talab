import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "./supabase";
import { cleanText, escapeSearchTerm, phoneSearchDigits } from "./phone";

/**
 * Customer ids matching a board search (name substring, or phone digits
 * substring against stored +20 numbers). Runs BEFORE the orders limit so
 * search can find orders beyond the newest 200. Term is sanitized before
 * it reaches PostgREST filter syntax.
 */
export async function searchCustomerIds(
  supabase: SupabaseClient,
  businessId: string,
  q: string,
): Promise<string[]> {
  const nameNeedle = escapeSearchTerm(q);
  const digits = phoneSearchDigits(q);
  const orTerms: string[] = [];
  if (nameNeedle) orTerms.push(`name.ilike.%${nameNeedle}%`);
  if (digits) orTerms.push(`phone_e164.ilike.%${digits}%`);
  if (orTerms.length === 0) return [];

  const { data } = await supabase
    .from("customers")
    .select("id")
    .eq("business_id", businessId)
    .or(orTerms.join(","))
    .limit(500);
  return (data ?? []).map((r) => r.id as string);
}

export interface MatchedCustomer {
  customerId: string;
  created: boolean;
}

/**
 * Match or create a Customer by normalized phone within one Business
 * (unique (business_id, phone_e164)). Returns null when there is no usable
 * phone — the Order then stands without a Customer link.
 */
export async function matchOrCreateCustomer(
  businessId: string,
  input: { name: string | null; phoneE164: string | null; address: string | null },
): Promise<MatchedCustomer | null> {
  if (!input.phoneE164) return null;
  const supabase = createServiceClient();

  const { data: existing } = await supabase
    .from("customers")
    .select("id, name, default_address")
    .eq("business_id", businessId)
    .eq("phone_e164", input.phoneE164)
    .maybeSingle();

  if (existing) {
    const patch: Record<string, string> = {};
    if (!existing.name && input.name) patch.name = input.name;
    if (!existing.default_address && input.address) patch.default_address = input.address;
    if (Object.keys(patch).length > 0) {
      await supabase.from("customers").update(patch).eq("id", existing.id);
    }
    return { customerId: existing.id as string, created: false };
  }

  const { data, error } = await supabase
    .from("customers")
    .insert({
      business_id: businessId,
      name: cleanText(input.name),
      phone_e164: input.phoneE164,
      default_address: cleanText(input.address),
    })
    .select("id")
    .single();

  if (error) {
    // 23505 = a concurrent confirm created this customer first: reuse it.
    if ((error as { code?: string }).code === "23505") {
      const { data: raced } = await supabase
        .from("customers")
        .select("id")
        .eq("business_id", businessId)
        .eq("phone_e164", input.phoneE164)
        .maybeSingle();
      if (raced) return { customerId: raced.id as string, created: false };
    }
    throw new Error(`customer create failed: ${error.message}`);
  }
  return { customerId: data.id as string, created: true };
}
