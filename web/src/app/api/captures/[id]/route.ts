import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { CaptureIdSchema } from "@/lib/data/schemas";
import { discardCapture, restoreCapture, unconfirmCapture } from "@/lib/data/mutations";
import { readJsonCapped } from "@/lib/request-body";
import { z } from "zod";

type Ctx = { params: Promise<{ id: string }> };

/** DELETE /api/captures/:id — discard a pending capture. Confirmed orders are
 *  never affected; already-confirmed/discarded captures return 409. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { id } = await ctx.params;
  const parsed = CaptureIdSchema.safeParse(id);
  if (!parsed.success) return NextResponse.json({ error: "capture_not_found" }, { status: 404 });

  try {
    await discardCapture(session.sellerId, parsed.data);
    revalidatePath("/inbox");
    revalidatePath(`/inbox/${parsed.data}/review`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "capture_not_pending") {
      return NextResponse.json({ error: "capture_not_pending" }, { status: 409 });
    }
    if (message === "capture_not_found") {
      return NextResponse.json({ error: "capture_not_found" }, { status: 404 });
    }
    console.error("capture discard failed", e);
    return NextResponse.json({ error: "capture_discard_failed" }, { status: 500 });
  }
}

const UndoBodySchema = z.object({ action: z.enum(["restore", "unconfirm"]) });

/** PATCH /api/captures/:id { action: "restore" | "unconfirm" } — toast undo. */
export async function PATCH(req: Request, ctx: Ctx) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { id } = await ctx.params;
  const parsed = CaptureIdSchema.safeParse(id);
  if (!parsed.success) return NextResponse.json({ error: "capture_not_found" }, { status: 404 });
  const body = await readJsonCapped(req, 4 * 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsedBody = UndoBodySchema.safeParse(body.value);
  if (!parsedBody.success) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    if (parsedBody.data.action === "restore") {
      await restoreCapture(session.sellerId, parsed.data);
    } else {
      await unconfirmCapture(session.sellerId, parsed.data);
    }
    revalidatePath("/inbox");
    revalidatePath("/orders");
    revalidatePath("/orders/[id]", "page");
    revalidatePath("/summary");
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (
      message === "capture_not_discarded" ||
      message === "capture_not_confirmed" ||
      message === "order_not_new"
    ) {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    if (message === "order_not_found" || message === "capture_not_found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    console.error("capture undo failed", e);
    return NextResponse.json({ error: "capture_undo_failed" }, { status: 500 });
  }
}
