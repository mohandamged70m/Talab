import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { ConfirmCaptureInputSchema } from "@/lib/data/schemas";
import { confirmCapture } from "@/lib/data/mutations";
import { readJsonCapped } from "@/lib/request-body";

const MAX_CONFIRM_BYTES = 128 * 1024;

/** POST /api/orders/confirm — Owner-confirmed pending capture -> Order. */
export async function POST(req: Request) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const body = await readJsonCapped(req, MAX_CONFIRM_BYTES);
  if (!body.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = ConfirmCaptureInputSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }
  try {
    const result = await confirmCapture(session.sellerId, session.userId, parsed.data);
    revalidatePath("/orders");
    revalidatePath(`/orders/${result.orderId}`);
    revalidatePath("/inbox");
    revalidatePath("/customers");
    revalidatePath("/customers/[id]", "page");
    if (result.customerId) revalidatePath(`/customers/${result.customerId}`);
    revalidatePath("/summary");
    revalidatePath(`/inbox/${parsed.data.captureId}/review`);
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "invalid_phone") return NextResponse.json({ error: message }, { status: 400 });
    if (message === "capture_not_pending") {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    if (message === "capture_not_found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    if (message === "unpriced_items") {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    console.error("confirm failed", e);
    return NextResponse.json({ error: "confirm_failed" }, { status: 500 });
  }
}
