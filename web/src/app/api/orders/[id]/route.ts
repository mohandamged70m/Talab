import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { OrderIdSchema } from "@/lib/data/schemas";
import { deleteOrder } from "@/lib/data/mutations";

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
