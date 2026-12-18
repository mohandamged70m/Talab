import { NextResponse } from "next/server";
import { getSessionSeller } from "@/lib/session";
import { OrderStatusSchema } from "@/lib/data/schemas";
import { countPendingCaptures, listOrdersBoard } from "@/lib/data/queries";

/** GET /api/orders?status=&q= — board data. `q` resolves to matching
 *  customers server-side BEFORE the 200-row limit. */
export async function GET(req: Request) {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  const { searchParams } = new URL(req.url);
  const statusParam = searchParams.get("status");
  const status = statusParam ? OrderStatusSchema.safeParse(statusParam) : null;
  if (status && !status.success) {
    return NextResponse.json({ error: "invalid_status" }, { status: 400 });
  }
  const q = (searchParams.get("q") ?? "").trim();

  try {
    const [orders, staleDrafts] = await Promise.all([
      listOrdersBoard(session.sellerId, {
        status: status?.success ? status.data : undefined,
        q: q || undefined,
      }),
      countPendingCaptures(session.sellerId),
    ]);
    return NextResponse.json({ orders, staleDrafts });
  } catch (e) {
    console.error("orders list failed", e);
    return NextResponse.json({ error: "orders_failed" }, { status: 500 });
  }
}
