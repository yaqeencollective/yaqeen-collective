import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { loadFinance } from "@/lib/finance/data";
import { addMonthsClamped, summarise } from "@/lib/finance/expenses";
import { analyse, DEFAULT_ASSUMPTIONS, inventoryAndPricing } from "@/lib/finance/profit";
import { normalisePlan, project } from "@/lib/finance/planning";
import { costOn } from "@/lib/finance/costs";

const today = () => new Date().toISOString().slice(0, 10);
const RANGES = ["30d", "month", "90d", "12m"] as const;
type Range = (typeof RANGES)[number];
function periodFor(range: Range, t: string): { from: string; to: string } {
  if (range === "month") return { from: `${t.slice(0, 7)}-01`, to: t };
  if (range === "90d") return { from: new Date(Date.parse(`${t}T00:00:00Z`) - 89 * 86_400_000).toISOString().slice(0, 10), to: t };
  if (range === "12m") return { from: addMonthsClamped(t, -12), to: t };
  return { from: new Date(Date.parse(`${t}T00:00:00Z`) - 29 * 86_400_000).toISOString().slice(0, 10), to: t };
}

/**
 * Financial overview for the founder: revenue, profit (only when complete), cash movement, stock value, pricing review, expenses and the
 * planning scenarios. Read-only. Revenue comes from paid, non-test orders (Stripe is authoritative); nothing here changes a price or a cost.
 */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const u = new URL(req.url);
    const range: Range = (RANGES as readonly string[]).includes(u.searchParams.get("range") ?? "") ? (u.searchParams.get("range") as Range) : "30d";
    const t = today();
    const { from, to } = periodFor(range, t);
    const f = await loadFinance(db, addMonthsClamped(t, -13));
    const assumptions = { ...DEFAULT_ASSUMPTIONS, feeBps: f.settings.paymentFeeBps, feeFixedPence: f.settings.paymentFeeFixedPence, packagingPerOrderPence: f.settings.packagingPerOrderPence, postagePerOrderPence: f.settings.postagePerOrderPence };
    const result = analyse({ from, to, orders: f.orders, costs: f.costs, launch: f.launch, expenses: f.expenses, commissionsPence: f.commissionsByPeriod(from, to), assumptions, vatRegistered: f.vatRegistered });
    const inv = inventoryAndPricing(f.variants, f.costs, f.launch, t, assumptions, f.vatRegistered);
    const handles = [...new Set(f.variants.map((v) => v.handle))];
    const productCosts = handles.map((h) => {
      const cur = costOn(f.costs, h, null, t, f.launch[h], f.vatRegistered);
      const prices = f.variants.filter((v) => v.handle === h).map((v) => v.pricePence);
      return { handle: h, title: f.titles[h] ?? h, retailMinPence: Math.min(...prices), retailMaxPence: Math.max(...prices), current: cur ? { landedPence: cur.landedPence, fulfilmentPence: cur.fulfilmentPence, source: cur.source } : null, history: f.costs.filter((c) => c.productHandle === h).length };
    });
    return NextResponse.json({
      range, period: { from, to }, asOf: t, result, ledger: summarise(f.expenses, t), inventory: { ...inv, pricing: inv.pricing.slice(0, 400) }, productCosts,
      plan: { config: f.plan, projections: { conservative: project(f.plan.scenarios.conservative), realistic: project(f.plan.scenarios.realistic), ambitious: project(f.plan.scenarios.ambitious) } },
      assumptions, vatRegistered: f.vatRegistered, missingTables: f.missingTables,
      notes: { expenseCount: f.expenses.length, costRows: f.costs.length, orderCount: f.orders.length },
    });
  });
}

/** Save the planning scenarios (assumptions only; never results). */
export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = await req.json().catch(() => null) as { plan?: unknown } | null;
    if (!body?.plan) return bad("Nothing to save.");
    const plan = { ...normalisePlan(body.plan), updatedOn: today() };
    const { error } = await db.from("site_content").upsert({ key: "config.finance_plan", value: plan, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "finance.plan", "config.finance_plan", { updatedOn: plan.updatedOn });
    return NextResponse.json({ ok: true, plan });
  });
}
