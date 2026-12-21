import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { UpdateSellerTemplatesInputSchema } from "@/lib/data/schemas";
import { updateSellerMessageTemplates } from "@/lib/data/mutations";
import { readJsonCapped } from "@/lib/request-body";

/** PATCH /api/sellers/templates — save the editable WhatsApp message templates. */
export async function PATCH(req: Request) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const body = await readJsonCapped(req, 16 * 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = UpdateSellerTemplatesInputSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    await updateSellerMessageTemplates(session.sellerId, parsed.data.templates);
    revalidatePath("/settings");
    revalidatePath("/orders");
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("seller templates update failed", e);
    return NextResponse.json({ error: "templates_update_failed" }, { status: 500 });
  }
}
