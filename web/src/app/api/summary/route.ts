import { NextResponse } from "next/server";
import { getSessionBusiness } from "@/lib/session";
import { getDailySummary } from "@/lib/summary";

/** GET /api/summary — Daily Summary (ticket 08); see lib/summary.ts. */
export async function GET() {
  const session = await getSessionBusiness();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  return NextResponse.json(await getDailySummary(session.businessId));
}
