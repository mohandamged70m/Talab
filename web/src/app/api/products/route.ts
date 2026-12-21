import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { ProductInputSchema } from "@/lib/data/schemas";
import { createProduct } from "@/lib/data/mutations";
import { listProducts } from "@/lib/data/queries";
import { readJsonCapped } from "@/lib/request-body";

/** GET /api/products?q= — the Seller's catalog, alphabetical. */
export async function GET(req: Request) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();

  try {
    const products = await listProducts(session.sellerId, { q: q || undefined });
    return NextResponse.json({ products });
  } catch (e) {
    console.error("products list failed", e);
    return NextResponse.json({ error: "products_failed" }, { status: 500 });
  }
}

/** POST /api/products — create a catalog product (409 on duplicate name). */
export async function POST(req: Request) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const body = await readJsonCapped(req, 8 * 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = ProductInputSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    const product = await createProduct(session.sellerId, parsed.data);
    revalidatePath("/products");
    return NextResponse.json({ product }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "product_exists") {
      return NextResponse.json({ error: "product_exists" }, { status: 409 });
    }
    console.error("product create failed", e);
    return NextResponse.json({ error: "product_create_failed" }, { status: 500 });
  }
}
