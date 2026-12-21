import { NextResponse } from "next/server";
import { getSessionSeller } from "@/lib/session";
import { getLatestOrder } from "@/lib/data/queries";

/** GET /api/orders/latest — one row, polled by the new-order notifier. */
export async function GET() {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  try {
    const latest = await getLatestOrder(session.sellerId);
    return NextResponse.json({ latest });
  } catch (e) {
    console.error("latest order lookup failed", e);
    return NextResponse.json({ error: "orders_failed" }, { status: 500 });
  }
}
