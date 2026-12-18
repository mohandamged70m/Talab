import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { CaptureIdSchema } from "@/lib/data/schemas";
import { discardCapture } from "@/lib/data/mutations";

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
