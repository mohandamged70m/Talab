import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { OrderIdSchema, OrderStatusSchema } from "@/lib/data/schemas";
import { bulkTransitionOrders, setOrderPayment } from "@/lib/data/mutations";
import { readJsonCapped } from "@/lib/request-body";
import { PaymentStatusSchema } from "@/lib/data/schemas";
import { z } from "zod";

const BodySchema = z.object({
  ids: z.array(OrderIdSchema).min(1).max(100),
  to: OrderStatusSchema.optional(),
  payment_status: PaymentStatusSchema.optional(),
});

/** POST /api/orders/bulk { ids, to? , payment_status? } — bulk move / mark paid. */
export async function POST(req: Request) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const body = await readJsonCapped(req, 16 * 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = BodySchema.safeParse(body.value);
  if (!parsed.success || (!parsed.data.to && !parsed.data.payment_status)) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error?.issues }, { status: 400 });
  }
  try {
    let ok: string[] = [];
    const failed: Array<{ id: string; error: string }> = [];
    if (parsed.data.to) {
      const result = await bulkTransitionOrders(session.sellerId, session.userId, parsed.data.ids, parsed.data.to);
      ok = result.ok;
      failed.push(...result.failed);
    } else if (parsed.data.payment_status) {
      for (const id of parsed.data.ids) {
        try {
          await setOrderPayment(session.sellerId, id, parsed.data.payment_status);
          ok.push(id);
        } catch (e) {
          failed.push({ id, error: e instanceof Error ? e.message : "unknown" });
        }
      }
    }
    revalidatePath("/orders");
    revalidatePath("/orders/[id]", "page");
    revalidatePath("/summary");
    revalidatePath("/");
    return NextResponse.json({ ok, failed });
  } catch (e) {
    console.error("orders bulk failed", e);
    return NextResponse.json({ error: "bulk_failed" }, { status: 500 });
  }
}
