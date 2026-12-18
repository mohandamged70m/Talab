import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { isSupabaseConfigured } from "@/lib/supabase";
import { SellerSetupInputSchema } from "@/lib/data/schemas";
import { createSellerForClerk } from "@/lib/data/mutations";
import { getSellerByClerkId } from "@/lib/data/queries";
import { readJsonCapped } from "@/lib/request-body";

/**
 * POST /api/sellers — create the caller's Seller (one per Clerk user).
 * The Clerk user id always comes from the session, never the request body.
 */
export async function POST(req: Request) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return NextResponse.json({ error: "auth_not_configured" }, { status: 503 });
  }
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });
  }

  const { userId, orgId } = await auth();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const existing = await getSellerByClerkId(userId);
  if (existing) {
    return NextResponse.json(
      { error: "seller_exists", sellerId: existing.id },
      { status: 409 },
    );
  }

  const rawBody = await readJsonCapped(req, 4 * 1024);
  if (!rawBody.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = SellerSetupInputSchema.safeParse(rawBody.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    const seller = await createSellerForClerk(userId, orgId ?? null, parsed.data);
    return NextResponse.json({ seller }, { status: 201 });
  } catch (e) {
    if (e instanceof Error && e.message === "seller_exists") {
      const existingRow = await getSellerByClerkId(userId);
      return NextResponse.json(
        { error: "seller_exists", sellerId: existingRow?.id },
        { status: 409 },
      );
    }
    console.error("seller create failed", e);
    return NextResponse.json({ error: "create_failed" }, { status: 500 });
  }
}
