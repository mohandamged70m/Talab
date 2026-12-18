import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionSeller } from "@/lib/session";
import { CustomerIdSchema, UpdateCustomerInputSchema } from "@/lib/data/schemas";
import { deleteCustomer, updateCustomer } from "@/lib/data/mutations";
import { readJsonCapped } from "@/lib/request-body";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/customers/:id — update owner-editable customer fields. */
export async function PATCH(req: Request, ctx: Ctx) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { id } = await ctx.params;
  const parsedId = CustomerIdSchema.safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "customer_not_found" }, { status: 404 });

  const body = await readJsonCapped(req, 8 * 1024);
  if (!body.ok) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const parsed = UpdateCustomerInputSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input", issues: parsed.error.issues }, { status: 400 });
  }
  try {
    await updateCustomer(session.sellerId, parsedId.data, parsed.data);
    revalidatePath("/customers");
    revalidatePath(`/customers/${parsedId.data}`);
    revalidatePath("/orders");
    revalidatePath("/summary");
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "customer_not_found") {
      return NextResponse.json({ error: "customer_not_found" }, { status: 404 });
    }
    console.error("customer update failed", e);
    return NextResponse.json({ error: "customer_update_failed" }, { status: 500 });
  }
}

/** DELETE /api/customers/:id — blocked (409 customer_has_orders) if the
 *  customer still has orders (orders_customer_fk ON DELETE RESTRICT). */
export async function DELETE(_req: Request, ctx: Ctx) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const { id } = await ctx.params;
  const parsedId = CustomerIdSchema.safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "customer_not_found" }, { status: 404 });
  try {
    await deleteCustomer(session.sellerId, parsedId.data);
    revalidatePath("/customers");
    revalidatePath(`/customers/${parsedId.data}`);
    revalidatePath("/summary");
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "customer_has_orders") {
      return NextResponse.json({ error: "customer_has_orders" }, { status: 409 });
    }
    if (message === "customer_not_found") {
      return NextResponse.json({ error: "customer_not_found" }, { status: 404 });
    }
    console.error("customer delete failed", e);
    return NextResponse.json({ error: "customer_delete_failed" }, { status: 500 });
  }
}
