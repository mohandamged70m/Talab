import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { ProductIdSchema, ProductUpdateSchema } from "@/lib/data/schemas";
import { deleteProduct, updateProduct } from "@/lib/data/mutations";
import { readJsonCapped } from "@/lib/request-body";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/products/:id — update name/aliases/price/active. */
export async function PATCH(req: Request, ctx: Ctx) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { id } = await ctx.params;
  const parsedId = ProductIdSchema.safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "product_not_found" }, { status: 404 });

  const body = await readJsonCapped(req, 8 * 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = ProductUpdateSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    await updateProduct(session.sellerId, parsedId.data, parsed.data);
    revalidatePath("/products");
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "product_not_found") {
      return NextResponse.json({ error: "product_not_found" }, { status: 404 });
    }
    if (message === "product_exists") {
      return NextResponse.json({ error: "product_exists" }, { status: 409 });
    }
    console.error("product update failed", e);
    return NextResponse.json({ error: "product_update_failed" }, { status: 500 });
  }
}

/** DELETE /api/products/:id */
export async function DELETE(_req: Request, ctx: Ctx) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { id } = await ctx.params;
  const parsedId = ProductIdSchema.safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "product_not_found" }, { status: 404 });

  try {
    await deleteProduct(session.sellerId, parsedId.data);
    revalidatePath("/products");
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "product_not_found") {
      return NextResponse.json({ error: "product_not_found" }, { status: 404 });
    }
    console.error("product delete failed", e);
    return NextResponse.json({ error: "product_delete_failed" }, { status: 500 });
  }
}
