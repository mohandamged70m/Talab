import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { OrderIdSchema, UpdateOrderInputSchema } from "@/lib/data/schemas";
import { deleteOrder, updateOrder } from "@/lib/data/mutations";
import { readJsonCapped } from "@/lib/request-body";

type Ctx = { params: Promise<{ id: string }> };

/** DELETE /api/orders/:id — delete an order (items + status history cascade). */
export async function DELETE(_req: Request, ctx: Ctx) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { id } = await ctx.params;
  const parsed = OrderIdSchema.safeParse(id);
  if (!parsed.success) return NextResponse.json({ error: "order_not_found" }, { status: 404 });
  try {
    const deleted = await deleteOrder(session.sellerId, parsed.data);
    if (!deleted) return NextResponse.json({ error: "order_not_found" }, { status: 404 });
    revalidatePath("/orders");
    revalidatePath(`/orders/${parsed.data}`);
    revalidatePath("/customers");
    revalidatePath("/customers/[id]", "page");
    revalidatePath("/summary");
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "order_not_found") {
      return NextResponse.json({ error: "order_not_found" }, { status: 404 });
    }
    console.error("order delete failed", e);
    return NextResponse.json({ error: "order_delete_failed" }, { status: 500 });
  }
}

/** PATCH /api/orders/:id — notes, fee, payment method/status, delivery date. */
export async function PATCH(req: Request, ctx: Ctx) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { id } = await ctx.params;
  const parsedId = OrderIdSchema.safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "order_not_found" }, { status: 404 });
  const body = await readJsonCapped(req, 8 * 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = UpdateOrderInputSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }
  try {
    await updateOrder(session.sellerId, parsedId.data, parsed.data);
    revalidatePath("/orders");
    revalidatePath(`/orders/${parsedId.data}`);
    revalidatePath("/summary");
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "order_not_found") return NextResponse.json({ error: message }, { status: 404 });
    console.error("order update failed", e);
    return NextResponse.json({ error: "order_update_failed" }, { status: 500 });
  }
}
