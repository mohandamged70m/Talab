import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase";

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

  const supabase = createServiceClient();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const confirmedCutoff = new Date(Date.now() - 7 * DAY_MS).toISOString();
  const unconfirmedCutoff = new Date(Date.now() - 30 * DAY_MS).toISOString();

  const [confirmedRes, unconfirmedRes] = await Promise.all([
    supabase
      .from("inbox_items")
      .select("id, media_path")
      .eq("status", "confirmed")
      .lt("confirmed_at", confirmedCutoff)
      .not("media_path", "is", null)
      .limit(500),
    supabase
      .from("inbox_items")
      .select("id, media_path")
      .in("status", ["draft", "discarded"])
      .lt("created_at", unconfirmedCutoff)
      .not("media_path", "is", null)
      .limit(500),
  ]);
  const error = confirmedRes.error ?? unconfirmedRes.error;
  if (error) {
    console.error("retention query failed", error);
    return NextResponse.json({ error: "retention_failed" }, { status: 500 });
  }

  const due = [...(confirmedRes.data ?? []), ...(unconfirmedRes.data ?? [])];
  const paths = due.map((r) => r.media_path as string).filter(Boolean);
  let deleted = 0;
  if (paths.length > 0) {
    const { error: sErr } = await supabase.storage.from("inbox-media").remove(paths);
    if (sErr) {
      console.error("retention storage delete failed", sErr);
      return NextResponse.json({ error: "retention_failed" }, { status: 500 });
    }
    const { error: uErr } = await supabase
      .from("inbox_items")
      .update({ media_path: null })
      .in("id", due.map((r) => r.id));
    if (uErr) {
      console.error("retention update failed", uErr);
      return NextResponse.json({ error: "retention_failed" }, { status: 500 });
    }
    deleted = paths.length;
  }

  return NextResponse.json({ deleted });
}
