import type { AdminDb } from "../admin-route";
import { publishingQueue, publishingRoutes, type QueueItem } from "../acquisition/social";
import { monitorPartners } from "../acquisition/monitor";
import { loadPartnerInputs } from "../acquisition/loaders";
import { ramadanCalendar, ramadanReadiness } from "../acquisition/ramadan";
import { loadContentCatalogue } from "./workflows";
import { ENGINES } from "./registry";

/**
 * The three Part 2A agents that need no model: Social Media (publishing queue), Affiliates (partner monitor) and Ramadan (readiness).
 * They calculate from data we already hold, cost nothing, and write one report for the founder. They never post, pay, message or change data.
 */
export type Report = { title: string; summary: string; facts: Record<string, unknown>; actions: string[] };
const gbp = (p: number) => `£${(p / 100).toFixed(2)}`;
async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> { const r = await q; return r.error ? [] : r.data ?? []; }

export async function composeSocial(db: AdminDb, now: Date): Promise<Report> {
  const today = now.toISOString().slice(0, 10);
  const items = await soft<QueueItem>(db.from("content_items").select("id,title,stage,platform,format,publish_on,approved_at,publish_state,platform_ref").in("stage", ["approved", "scheduled", "published"]).limit(300));
  const conns = await soft<{ platform: string; status: string }>(db.from("social_connections").select("platform,status"));
  const q = publishingQueue(items, today); const routes = publishingRoutes(conns); const c = q.counts;
  const actions = q.entries.filter((e) => e.lane === "overdue" || e.lane === "due_today" || e.lane === "unscheduled").slice(0, 10).map((e) => `${e.title}: ${e.action}`);
  return { title: `Publishing queue: ${c.overdue} overdue, ${c.due_today} due today`, summary: `${items.length} approved items. ${c.overdue} overdue, ${c.due_today} due today, ${c.this_week} this week, ${c.unscheduled} without a date, ${c.done} recorded as posted. Nothing is posted automatically.`, facts: { counts: c, routes }, actions };
}

export async function composePartners(db: AdminDb, now: Date): Promise<Report> {
  const m = monitorPartners(await loadPartnerInputs(db, now.toISOString().slice(0, 10)), now.toISOString().slice(0, 10));
  const act = m.alerts.filter((a) => a.level === "act");
  return { title: `Partner monitor: ${m.rows.length} partner${m.rows.length === 1 ? "" : "s"}, ${gbp(m.totals.owedPence)} owed`, summary: `${m.rows.length} partners. Commission owed ${gbp(m.totals.owedPence)}, pending approval ${gbp(m.totals.pendingPence)}, paid ${gbp(m.totals.paidPence)}. ${act.length} need action. Calculations only; nothing is paid automatically.`,
    facts: { totals: m.totals, partners: m.rows.map((r) => ({ name: r.creator.name, orders: r.orders, revenuePence: r.revenuePence, owedPence: r.owedPence, contributionPence: r.contributionPence })) }, actions: m.alerts.slice(0, 12).map((a) => a.text) };
}

export async function composeRamadan(db: AdminDb, now: Date): Promise<Report> {
  const today = now.toISOString().slice(0, 10);
  const [settings] = await soft<{ ramadan_start: string | null; eid_al_fitr: string | null; dates_confirmed: boolean }>(db.from("acquisition_settings").select("ramadan_start,eid_al_fitr,dates_confirmed").limit(1));
  const start = settings?.ramadan_start ?? null; const cal = ramadanCalendar(start, settings?.eid_al_fitr ?? null, settings?.dates_confirmed ?? false);
  const cat = await loadContentCatalogue(db).catch(() => []);
  const [{ data: vars }, launch] = await Promise.all([db.from("product_variants").select("product_id,inventory_quantity").limit(2000), soft<Record<string, unknown>>(db.from("launch_items").select("product_handle,incoming_qty,incoming_eta").limit(200))]);
  const { data: prods } = await db.from("products").select("id,handle").limit(200);
  const idOf = new Map(((prods ?? []) as { id: string; handle: string }[]).map((p) => [p.handle, p.id]));
  const units = (h: string) => ((vars ?? []) as { product_id: string; inventory_quantity: number | null }[]).filter((v) => v.product_id === idOf.get(h)).reduce((s, v) => s + Math.max(0, v.inventory_quantity ?? 0), 0);
  const r = ramadanReadiness(cat.map((p) => {
    const l = launch.find((x) => x.product_handle === p.handle);
    return { handle: p.handle, title: p.title, status: p.status, countedUnits: units(p.handle), leadTimeDays: null, incomingQty: Number(l?.incoming_qty ?? 0), incomingEta: (l?.incoming_eta as string | null) ?? null };
  }), start, today);
  const upcoming = cal.tasks.filter((t) => t.due_on >= today).slice(0, 5);
  const ready = r.products.filter((p) => p.state === "ready").length;
  return { title: start ? `Ramadan readiness: ${ready} of ${r.products.length} products ready` : "Ramadan readiness: set the expected start date", summary: `${cal.caveat} ${ready} of ${r.products.length} products have counted stock. ${r.risks.length} at risk.`,
    facts: { start, confirmed: settings?.dates_confirmed ?? false, products: r.products.map((p) => ({ handle: p.handle, state: p.state, advertise: p.canAdvertiseAsAvailable })), next: upcoming.map((t) => ({ due_on: t.due_on, title: t.title })) },
    actions: [...r.risks.slice(0, 8), ...upcoming.slice(0, 3).map((t) => `${t.due_on}: ${t.title}`)] };
}

export type Compose = (db: AdminDb, now: Date) => Promise<Report>;
/** Same guards as the Insights runner: the agent must be switched on, and every run and report is recorded for the founder to read. */
export async function runRulesReport(db: AdminDb, key: string, trigger: "manual" | "schedule", compose: Compose, now = new Date(), extra = false): Promise<{ ok: true; runId: string; summary: string } | { ok: false; error: string; status: number }> {
  const { data: agent } = await db.from("ai_agents").select("key,status").eq("key", key).maybeSingle();
  if (!agent) return { ok: false, error: "Unknown agent.", status: 404 };
  if (agent.status !== "active") return { ok: false, error: "Switch the agent on first.", status: 409 };
  if (!extra && ENGINES[key] !== "rules") return { ok: false, error: "This agent needs a model.", status: 409 };
  const { data: run, error } = await db.from("ai_runs").insert({ agent_key: key, trigger }).select("id").single();
  if (error || !run) return { ok: false, error: "Could not start the run.", status: 500 };
  try {
    const r = await compose(db, now);
    // Daily extra workflows only ask for the founder's attention when there is something to act on; the run summary is always recorded.
    const { error: aErr } = extra && !r.actions.length ? { error: null } : await db.from("ai_approvals").insert({ agent_key: key, run_id: run.id, kind: "report", title: r.title.slice(0, 160), payload: { summary: r.summary, actions: r.actions, facts: r.facts } });
    if (aErr) throw new Error("Could not save the report.");
    await db.from("ai_runs").update({ status: "succeeded", summary: r.summary.slice(0, 900), finished_at: new Date().toISOString() }).eq("id", run.id);
    return { ok: true, runId: run.id, summary: r.summary };
  } catch (e) {
    await db.from("ai_runs").update({ status: "failed", error: String((e as Error).message ?? e).slice(0, 900), finished_at: new Date().toISOString() }).eq("id", run.id);
    return { ok: false, error: "The run failed. The reason is saved with the run.", status: 500 };
  }
}
export const RULES_COMPOSERS: Record<string, Compose> = { social: composeSocial, affiliate: composePartners, ramadan: composeRamadan };
