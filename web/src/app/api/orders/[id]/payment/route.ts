import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { OrderIdSchema, PaymentStatusSchema } from "@/lib/data/schemas";
import { setOrderPayment } from "@/lib/data/mutations";
import { readJsonCapped } from "@/lib/request-body";
import { z } from "zod";

const BodySchema = z.object({ payment_status: PaymentStatusSchema });

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/orders/:id/payment { payment_status } — one-tap collection. */
export async function POST(req: Request, ctx: Ctx) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { id } = await ctx.params;
  const parsedId = OrderIdSchema.safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "order_not_found" }, { status: 404 });
  const body = await readJsonCapped(req, 4 * 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = BodySchema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    await setOrderPayment(session.sellerId, parsedId.data, parsed.data.payment_status);
    revalidatePath("/orders");
    revalidatePath(`/orders/${parsedId.data}`);
    revalidatePath("/summary");
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "order_not_found") return NextResponse.json({ error: message }, { status: 404 });
    console.error("order payment failed", e);
    return NextResponse.json({ error: "payment_failed" }, { status: 500 });
  }
}
