import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import site from "../../../../../data/site.json";
import { createServerClient } from "@/lib/supabase/server";
import { gatherDigestInput } from "@/lib/agents/data";
import { runDue } from "@/lib/agents/runner";

const safeEqual = (a: string, b: string) => { const x = Buffer.from(a); const y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/**
 * Wake-up for scheduled agents (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`). Without CRON_SECRET the route is closed:
 * it never runs on an unauthenticated request. It does nothing unless an enabled schedule is due.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  if (!safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  try {
    const db = createServerClient();
    const result = await runDue(db, { gather: gatherDigestInput, ownerEmail: process.env.ADMIN_ALERT_EMAIL || site.brand.supportEmail });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Run failed." }, { status: 500 });
  }
}
