import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { DEFAULT_AUTOMATION, parseAutomation, levelOf } from "@/lib/automation";
import { DEFAULT_JOURNEY_CONFIG, JOURNEYS, parseJourneyConfig } from "@/lib/journeys";

/** Growth Hub > Automation. One set of rules approved once; an emergency stop; per-agent and per-journey switches; and the history of what ran. Nothing here sends mail. */
const KEY = "config.automation";
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const [{ data: row }, { data: jr }, { data: agents }, { data: hist }, { data: subs }, { data: out }] = await Promise.all([
      db.from("site_content").select("value").eq("key", KEY).maybeSingle(), db.from("site_content").select("value").eq("key", "config.journeys").maybeSingle(),
      db.from("ai_agents").select("key,name,status").order("key"), db.from("audit_log").select("actor,action,subject,detail,created_at").or("action.like.automation.%,action.eq.email_suppressed").order("created_at", { ascending: false }).limit(30),
      db.from("subscribers").select("status,confirmed_at").limit(20000), db.from("email_outbox").select("status,created_at").gte("created_at", new Date(Date.now() - 7 * 86_400_000).toISOString()).limit(20000),
    ]);
    const cfg = parseAutomation(row?.value); const journeyModes = parseJourneyConfig(jr?.value ?? DEFAULT_JOURNEY_CONFIG);
    const S = (subs ?? []) as { status: string; confirmed_at: string | null }[];
    const audience = { confirmedMarketing: S.filter((s) => s.status === "subscribed" && s.confirmed_at).length, unconfirmed: S.filter((s) => s.status === "pending").length, unsubscribed: S.filter((s) => s.status === "unsubscribed").length, bounced: S.filter((s) => s.status === "bounced").length };
    const O = (out ?? []) as { status: string }[];
    return NextResponse.json({
      config: cfg, defaults: DEFAULT_AUTOMATION, journeyModes,
      journeys: Object.values(JOURNEYS).map((j) => ({ key: j.key, label: j.label, steps: j.steps.length })), agents: agents ?? [], history: hist ?? [], audience,
      sends7d: { sent: O.filter((o) => o.status === "sent").length, failed: O.filter((o) => o.status === "failed").length },
      webhookConfigured: Boolean(process.env.RESEND_WEBHOOK_SECRET), levels: { green: "Runs on its own: research, analysis, reports, drafts, stock monitoring, dashboards.", amber: "Runs only inside the rules you approve here: marketing emails, journeys, restock messages, early access.", red: "Always needs you: spending, buying stock, prices, discounts, contracts, commissions, unverified religious claims." },
      redExamples: ["spend_money", "buy_stock", "change_price", "create_discount"].map((a) => [a, levelOf(a)]),
    });
  });
}
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = (await req.json().catch(() => null)) as { action?: string; [k: string]: unknown } | null; if (!body?.action) return bad("Missing action.");
    const { data: row } = await db.from("site_content").select("value").eq("key", KEY).maybeSingle(); const cur = parseAutomation(row?.value); let next = cur; let label = body.action;
    if (body.action === "pause") next = { ...cur, paused: true };
    else if (body.action === "resume") next = { ...cur, paused: false };
    else if (body.action === "approve_rules") next = { ...cur, approvedAt: new Date().toISOString(), approvedBy: `admin:${userId}`, rulesVersion: cur.rulesVersion + 1 };
    else if (body.action === "revoke_rules") next = { ...cur, approvedAt: null, approvedBy: null };
    else if (body.action === "set") { const p = body.patch as Record<string, unknown> | undefined; if (!p) return bad("Missing patch."); const merged = parseAutomation({ ...cur, ...p, agents: { ...cur.agents, ...(p.agents as object | undefined) }, journeys: { ...cur.journeys, ...(p.journeys as object | undefined) } }); next = { ...merged, approvedAt: null, approvedBy: null, rulesVersion: cur.rulesVersion }; label = "rules changed, approval cleared"; }   // changing any rule clears the approval: it must be approved again
    else return bad("Unknown action.");
    const { error } = await db.from("site_content").upsert({ key: KEY, value: next }, { onConflict: "key" });
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, `automation.${body.action}`, "config.automation", { paused: next.paused, approved: Boolean(next.approvedAt), rulesVersion: next.rulesVersion, note: label });
    return NextResponse.json({ ok: true, config: next });
  });
}
