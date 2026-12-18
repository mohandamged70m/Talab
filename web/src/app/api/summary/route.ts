import { NextResponse } from "next/server";
import { getSessionSeller } from "@/lib/session";
import { getDailySummary } from "@/lib/data/queries";

/** GET /api/summary — today's Daily Summary (Cairo day). */
export async function GET() {
  const session = await getSessionSeller();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  try {
    return NextResponse.json(await getDailySummary(session.sellerId));
  } catch (e) {
    console.error("summary failed", e);
    return NextResponse.json({ error: "summary_failed" }, { status: 500 });
  }
}
