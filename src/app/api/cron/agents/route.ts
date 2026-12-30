import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import site from "../../../../../data/site.json";
import { createServerClient } from "@/lib/supabase/server";
import { gatherDigestInput } from "@/lib/agents/data";
import { enqueueDue, missedRuns, processQueue } from "@/lib/agents/queue";
import { KNOWN_WORKFLOWS, buildHandlers } from "@/lib/agents/workflows";
import { purgeGiveawayEntries } from "@/lib/giveaway-retention";
import { proposeJourneys, sendApprovedJourneys } from "@/lib/journey-run";
import { proposeJumuah, sendApprovedJumuah } from "@/lib/jumuah-run";
import { sendWeeklyReadiness } from "@/lib/daily-briefing";
import { runDrawAlerts } from "@/lib/draw-alerts";
import { sendDailyBriefing } from "@/lib/daily-briefing";

const safeEqual = (a: string, b: string) => { const x = Buffer.from(a); const y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/**
 * Wake-up for scheduled agents (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`). Without CRON_SECRET the route is closed:
 * it never runs on an unauthenticated request. It does nothing unless an enabled schedule is due.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  if (!safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  // Preview deployments never run scheduled work: they share no production schedule and must not email or change real records.
  // Set CRON_ALLOW_PREVIEW=1 only on a throwaway preview you are testing on purpose; owner-only emails still apply.
  if (process.env.VERCEL_ENV === "preview" && process.env.CRON_ALLOW_PREVIEW !== "1") return NextResponse.json({ skipped: "preview" }, { status: 200 });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  try {
    const db = createServerClient();
    const now = new Date();
    const { data: schedules } = await db.from("ai_schedules").select("*");   // "*" so this works before and after migration 030 (workflow column)
    const sched = (schedules ?? []) as { agent_key: string; cron: string; enabled: boolean; workflow?: string | null }[];
    // Queue what is due (one job per schedule slot, idempotent), then work the queue. A missed wake-up runs late, never twice.
    const queued = await enqueueDue(db, sched, KNOWN_WORKFLOWS, now);
    const worked = await processQueue(db, buildHandlers(db, { ownerEmail: process.env.ADMIN_ALERT_EMAIL || site.brand.supportEmail }), { worker: `cron-${now.getTime().toString(36)}`, now, limit: 10 });
    const { data: lastRuns } = await db.from("ai_runs").select("agent_key,started_at").eq("trigger", "schedule").order("started_at", { ascending: false }).limit(200);
    const last: Record<string, string | null> = {};
    for (const r of (lastRuns ?? []) as { agent_key: string; started_at: string }[]) if (!(r.agent_key in last)) last[r.agent_key] = r.started_at;
    let retention: { giveaway: string; erased: number }[] = []; try { retention = await purgeGiveawayEntries(db, now); } catch { /* retention is retried on the next wake-up */ }
    let journeys: { proposed: number; sent: number; skipped: number } = { proposed: 0, sent: 0, skipped: 0 };
    try { const p = await proposeJourneys(db, now); const d = await sendApprovedJourneys(db, now); journeys = { proposed: p.proposed, sent: d.sent, skipped: d.skipped }; } catch { /* retried on the next wake-up */ }
    let briefing: { sent: boolean; reason?: string } = { sent: false }; try { briefing = await sendDailyBriefing(db, now); } catch { /* retried on the next wake-up */ }
    let weekly: { sent: boolean; reason?: string } = { sent: false }; try { weekly = await sendWeeklyReadiness(db, now); } catch { /* retried on the next wake-up */ }
    let jumuah: { proposed: boolean; sent: number } = { proposed: false, sent: 0 };
    try { const p = await proposeJumuah(db, now); const d = await sendApprovedJumuah(db, now); jumuah = { proposed: p.proposed, sent: d.sent }; } catch { /* retried on the next wake-up */ }
    let drawAlerts: { sent: string[] } = { sent: [] }; try { drawAlerts = await runDrawAlerts(db, now); } catch { /* retried on the next wake-up */ }
    const result = { drawAlerts, queued, worked, missed: missedRuns(sched, last, now), retention, journeys, jumuah, weekly, briefing };
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Run failed." }, { status: 500 });
  }
}
