import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { aiSpend, marginReadiness, parseInsightOp, summarise } from "@/lib/insights";
import { loadSalesForMonitor } from "@/lib/vat-data";

const today = () => new Date().toISOString().slice(0, 10);

/** Reads a table that may not exist yet (migration 014 not applied): an empty result, never an error. */
async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<{ rows: T[]; ready: boolean }> {
  const r = await q;
  return r.error ? { rows: [], ready: false } : { rows: r.data ?? [], ready: true };
}

/** Founder business intelligence. Read-only except approving what an agent proposes and the AI spending limits; no agent exists yet. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const asOf = today();
    const now = new Date().toISOString();
    const [sales, products, costs, agents, budget, usage, approvals, reviews] = await Promise.all([
      loadSalesForMonitor(db, asOf),
      db.from("products").select("handle,status").eq("status", "active"),
      db.from("launch_items").select("product_handle,unit_cost_pence"),
      soft<{ key: string; name: string; purpose: string; status: string; monthly_cap_pence: number }>(db.from("ai_agents").select("key,name,purpose,status,monthly_cap_pence").order("key")),
      soft<{ monthly_cap_pence: number }>(db.from("ai_budget").select("monthly_cap_pence").limit(1)),
      soft<{ agent_key: string; cost_pence: number; occurred_at: string }>(db.from("ai_usage").select("agent_key,cost_pence,occurred_at").gte("occurred_at", `${now.slice(0, 7)}-01T00:00:00.000Z`).limit(5000)),
      soft<{ id: string; agent_key: string; kind: string; title: string; status: string; created_at: string; payload: unknown }>(db.from("ai_approvals").select("id,agent_key,kind,title,status,created_at,payload").in("status", ["proposed", "approved"]).order("created_at", { ascending: false }).limit(50)),
      db.from("reviews").select("status", { count: "exact", head: false }).limit(1000),
    ]);
    const handles = ((products.data ?? []) as { handle: string }[]).map((p) => p.handle);
    const revs = (reviews.data ?? []) as { status: string }[];
    const cap = budget.rows[0]?.monthly_cap_pence ?? 0;
    return NextResponse.json({
      summary: summarise(sales.sales, asOf),
      counts: sales.counts,
      margin: marginReadiness(handles, (costs.data ?? []) as { product_handle: string; unit_cost_pence: number | null }[]),
      reviews: { pending: revs.filter((r) => r.status === "pending").length, approved: revs.filter((r) => r.status === "approved").length },
      ai: { ready: agents.ready, agents: agents.rows, approvals: approvals.rows, spend: aiSpend(usage.rows, now, cap) },
    });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const p = parseInsightOp(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const o = p.value;
    if (o.op === "decide" || o.op === "executed") {
      const patch = o.op === "decide" ? { status: o.decision, decided_by: `admin:${userId}`, decided_at: new Date().toISOString() } : { status: "executed" };
      const { data, error } = await db.from("ai_approvals").update(patch).eq("id", o.id).select("id").maybeSingle();
      if (error || !data) return bad("That item has already been decided or no longer exists.", 409);
      await audit(db, userId, `ai.approval.${o.op === "decide" ? o.decision : "executed"}`, o.id);
      return NextResponse.json({ ok: true });
    }
    if (o.op === "budget") {
      const { error } = await db.from("ai_budget").update({ monthly_cap_pence: o.capPence, updated_at: new Date().toISOString() }).eq("id", true);
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "ai.budget", "ai_budget", { capPence: o.capPence });
      return NextResponse.json({ ok: true });
    }
    // Activating an agent needs a monthly limit on it and overall: a zero limit means nothing can be spent.
    if (o.status === "active") {
      const [b, a] = await Promise.all([db.from("ai_budget").select("monthly_cap_pence").limit(1), db.from("ai_agents").select("monthly_cap_pence").eq("key", o.key).maybeSingle()]);
      const capNow = o.capPence ?? a.data?.monthly_cap_pence ?? 0;
      if ((b.data?.[0]?.monthly_cap_pence ?? 0) <= 0 || capNow <= 0) return bad("Set a monthly spending limit (overall and for this agent) before switching it on.", 409);
    }
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (o.status) patch.status = o.status;
    if (o.capPence !== undefined) patch.monthly_cap_pence = o.capPence;
    const { data, error } = await db.from("ai_agents").update(patch).eq("key", o.key).select("key").maybeSingle();
    if (error || !data) return bad("Unknown agent.", 404);
    await audit(db, userId, "ai.agent", o.key, { status: o.status ?? null, capPence: o.capPence ?? null });
    return NextResponse.json({ ok: true });
  });
}
