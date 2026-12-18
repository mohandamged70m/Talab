import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createServiceClient, isSupabaseConfigured } from "@/lib/supabase";
import { CreateBusinessInputSchema, createBusinessForOwner } from "@/lib/business";
import { readJsonCapped } from "@/lib/request-body";

/**
 * POST /api/businesses — create the caller's Business (ticket 01).
 * Business id always comes from the Clerk session, never the request body.
 */
export async function POST(req: Request) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return NextResponse.json({ error: "auth_not_configured" }, { status: 503 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });
  }

  const { userId, orgId } = await auth();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  // One Business per owner in the MVP session model (session.ts picks the
  // first membership) — a second create would be unreachable dead data.
  const supabase = createServiceClient();
  const { data: existing } = await supabase
    .from("members")
    .select("business_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (existing) {
    return NextResponse.json(
      { error: "business_exists", businessId: existing.business_id },
      { status: 409 },
    );
  }

  const rawBody = await readJsonCapped(req, 4 * 1024);
  if (!rawBody.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = CreateBusinessInputSchema.safeParse(rawBody.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    const business = await createBusinessForOwner(userId, orgId ?? null, parsed.data);
    return NextResponse.json({ business }, { status: 201 });
  } catch (e) {
    if (e instanceof Error && e.message === "business_exists") {
      const supabaseDup = createServiceClient();
      const { data: existingRow } = await supabaseDup
        .from("members")
        .select("business_id")
        .eq("user_id", userId)
        .limit(1)
        .maybeSingle();
      return NextResponse.json(
        { error: "business_exists", businessId: existingRow?.business_id },
        { status: 409 },
      );
    }
    console.error("business create failed", e);
    return NextResponse.json({ error: "create_failed" }, { status: 500 });
  }
}
