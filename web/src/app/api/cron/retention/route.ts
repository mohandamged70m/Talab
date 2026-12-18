import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { listCaptureMediaDueForRetention } from "@/lib/data/queries";
import { clearCaptureMedia, removeCaptureMediaObjects } from "@/lib/data/mutations";

function secretMatches(provided: string | null, secret: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * GET /api/cron/retention — delete raw media 7 days after confirmation (OQ5).
 * raw_text is kept (OQ7). Protected by CRON_SECRET (Bearer or x-cron-secret);
 * returns 503 when the secret is unset rather than running open.
 * Wire to Vercel Cron / any scheduler daily.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "cron_secret_not_configured" }, { status: 503 });

  const provided =
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? req.headers.get("x-cron-secret");
  if (!secretMatches(provided, secret)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });
  }

  const DAY_MS = 24 * 60 * 60 * 1000;
  const confirmedCutoff = new Date(Date.now() - 7 * DAY_MS).toISOString();
  const unconfirmedCutoff = new Date(Date.now() - 30 * DAY_MS).toISOString();

  try {
    const due = await listCaptureMediaDueForRetention(confirmedCutoff, unconfirmedCutoff);
    const paths = [...new Set(due.map((r) => r.media_path).filter(Boolean))];
    if (paths.length === 0) return NextResponse.json({ deleted: 0 });

    await removeCaptureMediaObjects(paths);
    await clearCaptureMedia([...new Set(due.map((r) => r.id))]);
    return NextResponse.json({ deleted: paths.length });
  } catch (e) {
    console.error("retention failed", e);
    return NextResponse.json({ error: "retention_failed" }, { status: 500 });
  }
}
