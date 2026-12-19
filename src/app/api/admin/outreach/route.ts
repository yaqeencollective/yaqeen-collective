import { NextResponse } from "next/server";
import { withAdmin, type AdminDb } from "@/lib/admin-route";
import { pipeline, type Opp } from "@/lib/outreach/crm";

/**
 * Founder view of the sales and procurement CRM (roadmap 1C.11). Read-only: it shows records, pending drafts and measured figures.
 * It sends nothing and writes nothing. Until migration 024 is applied it reports migration "not_applied" and empty lists.
 */
async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>) { const r = await q; return r.error ? { rows: [] as T[], ready: false } : { rows: r.data ?? [], ready: true }; }

export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const [orgs, opps, drafts, sup, supp] = await Promise.all([
      soft<Record<string, unknown>>(db.from("crm_organisations").select("id,name,segment,status,qualification_score,next_action,next_action_on").order("updated_at", { ascending: false }).limit(300)),
      soft<Record<string, unknown>>(db.from("crm_opportunities").select("id,organisation_id,title,stage,value_pence,actual_revenue_pence").limit(500)),
      soft<Record<string, unknown>>(db.from("crm_drafts").select("id,lane,to_address,subject,status,gate_blockers,gate_holds,approval_id,model_cost_pence,created_at").order("created_at", { ascending: false }).limit(100)),
      soft<Record<string, unknown>>(db.from("suppliers").select("id,name,country,status,reliability_score").limit(200)),
      soft<Record<string, unknown>>(db.from("crm_suppressions").select("value", { count: "exact", head: true })),
    ]);
    const o: Opp[] = opps.rows.map((r) => ({ stage: r.stage as Opp["stage"], valuePence: (r.value_pence as number | null) ?? null, actualRevenuePence: (r.actual_revenue_pence as number | null) ?? null }));
    return NextResponse.json({ migration: orgs.ready ? "applied" : "not_applied", organisations: orgs.rows, drafts: drafts.rows, suppliers: sup.rows, pipeline: pipeline(o), suppressionsReady: supp.ready, sends: "disabled" });
  });
}
