import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { CustomerIdSchema } from "@/lib/data/schemas";
import { createReorderCapture } from "@/lib/data/mutations";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/customers/:id/reorder — prefilled draft from the last order. */
export async function POST(_req: Request, ctx: Ctx) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { id } = await ctx.params;
  const parsed = CustomerIdSchema.safeParse(id);
  if (!parsed.success) return NextResponse.json({ error: "customer_not_found" }, { status: 404 });
  try {
    const result = await createReorderCapture(session.sellerId, parsed.data);
    revalidatePath("/inbox");
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "customer_not_found") return NextResponse.json({ error: message }, { status: 404 });
    if (message === "no_previous_order") return NextResponse.json({ error: message }, { status: 409 });
    console.error("reorder failed", e);
    return NextResponse.json({ error: "reorder_failed" }, { status: 500 });
  }
}
