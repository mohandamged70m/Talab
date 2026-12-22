import { NextResponse } from "next/server";
import { getSessionSeller } from "@/lib/session";
import { countPendingCaptures } from "@/lib/data/queries";

/** GET /api/inbox/count — pending drafts, polled by the nav badge. */
export async function GET() {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  try {
    const count = await countPendingCaptures(session.sellerId);
    return NextResponse.json({ count });
  } catch (e) {
    console.error("pending drafts count failed", e);
    return NextResponse.json({ error: "captures_failed" }, { status: 500 });
  }
}
