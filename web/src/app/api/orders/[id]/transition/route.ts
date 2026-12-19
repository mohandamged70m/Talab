import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { OrderStatusSchema } from "@/lib/data/schemas";
import { forceTransitionOrder, transitionOrder } from "@/lib/data/mutations";
import { readJsonCapped } from "@/lib/request-body";
import { z } from "zod";

const BodySchema = z.object({ to: OrderStatusSchema, force: z.boolean().optional() });

/** POST /api/orders/:id/transition { to } — board status move. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const body = await readJsonCapped(req, 4 * 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = BodySchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }
  const { id } = await ctx.params;
  try {
    if (parsed.data.force) {
      await forceTransitionOrder(session.sellerId, session.userId, id, parsed.data.to);
    } else {
      await transitionOrder(session.sellerId, session.userId, id, parsed.data.to);
    }
    revalidatePath("/");
    revalidatePath("/orders");
    revalidatePath(`/orders/${id}`);
    revalidatePath("/customers");
    revalidatePath("/customers/[id]", "page");
    revalidatePath("/summary");
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message.startsWith("invalid_transition")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    if (message === "order_not_found") {
      return NextResponse.json({ error: "order_not_found" }, { status: 404 });
    }
    console.error("transition failed", e);
    return NextResponse.json({ error: "transition_failed" }, { status: 500 });
  }
}
