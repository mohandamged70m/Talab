import { NextResponse } from "next/server";
import { getSessionBusiness } from "@/lib/session";
import { ConfirmOrderInputSchema, confirmDraft } from "@/lib/orders";

/** POST /api/orders/confirm — Owner-confirmed Draft -> Order (ticket 03). */
export async function POST(req: Request) {
  const session = await getSessionBusiness();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const parsed = ConfirmOrderInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }
  try {
    const result = await confirmDraft(session.businessId, session.userId, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "invalid_phone") return NextResponse.json({ error: message }, { status: 400 });
    if (message.includes("not_draft") || message.includes("not_found")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    console.error("confirm failed", e);
    return NextResponse.json({ error: "confirm_failed" }, { status: 500 });
  }
}
