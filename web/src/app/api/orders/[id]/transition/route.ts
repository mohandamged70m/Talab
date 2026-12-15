import { NextResponse } from "next/server";
import { getSessionBusiness } from "@/lib/session";
import { OrderStatusSchema, transitionOrder } from "@/lib/orders";
import { z } from "zod";

const BodySchema = z.object({ to: OrderStatusSchema });

/** POST /api/orders/:id/transition { to } — board status move (ticket 04). */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/transition">) {
  const session = await getSessionBusiness();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }
  const { id } = await ctx.params;
  try {
    await transitionOrder(session.businessId, session.userId, id, parsed.data.to);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message.startsWith("invalid_transition")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    if (message.includes("not_found")) return NextResponse.json({ error: "order_not_found" }, { status: 404 });
    console.error("transition failed", e);
    return NextResponse.json({ error: "transition_failed" }, { status: 500 });
  }
}
