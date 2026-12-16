import { z } from "zod";
import { createServiceClient } from "./supabase";

/** Roles within a Business (data-model.md). Helper view is P1. */
export const MemberRoleSchema = z.enum(["owner", "helper"]);
export type MemberRole = z.infer<typeof MemberRoleSchema>;

export const CreateBusinessInputSchema = z.object({
  name: z.string().min(1).max(120),
  language: z.enum(["ar", "en"]).default("ar"),
  currency: z.string().min(3).max(3).default("EGP"),
});
export type CreateBusinessInput = z.infer<typeof CreateBusinessInputSchema>;

/**
 * Create a Business + owner membership for a signed-in Clerk user.
 * `clerkOrgId` is the Clerk organization id (OQ3: Clerk Organizations);
 * nullable until the org exists — the row is keyed internally by uuid and
 * membership is by Clerk user id, which is what RLS policies check.
 */
export async function createBusinessForOwner(
  clerkUserId: string,
  clerkOrgId: string | null,
  input: CreateBusinessInput,
) {
  const data = CreateBusinessInputSchema.parse(input);
  const supabase = createServiceClient();

  const { data: business, error: bErr } = await supabase
    .from("businesses")
    .insert({
      owner_id: clerkUserId,
      clerk_org_id: clerkOrgId,
      name: data.name,
      language: data.language,
      currency: data.currency,
    })
    .select("id, name, language, currency, created_at")
    .single();
  if (bErr) throw new Error(`Failed to create business: ${bErr.message}`);

  const { error: mErr } = await supabase
    .from("members")
    .insert({ business_id: business.id, user_id: clerkUserId, role: "owner" });
  if (mErr) {
    // No orphan Businesses (session resolution keys off membership rows).
    await supabase.from("businesses").delete().eq("id", business.id);
    // 23505 = a concurrent create already made this user an owner.
    if ((mErr as { code?: string }).code === "23505") throw new Error("business_exists");
    throw new Error(`Failed to add owner membership: ${mErr.message}`);
  }

  return business;
}
