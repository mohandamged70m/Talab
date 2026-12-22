import { NextResponse } from "next/server";
import { getSessionSeller } from "@/lib/session";
import { getLatestPendingCapture } from "@/lib/data/queries";

/** GET /api/inbox/latest — one row, polled by the new-order notifier. */
export async function GET() {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  try {
    const latest = await getLatestPendingCapture(session.sellerId);
    return NextResponse.json({ latest });
  } catch (e) {
    console.error("latest capture lookup failed", e);
    return NextResponse.json({ error: "captures_failed" }, { status: 500 });
  }
}
