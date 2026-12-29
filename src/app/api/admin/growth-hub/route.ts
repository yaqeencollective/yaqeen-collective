import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { loadFinance } from "@/lib/finance/data";
import { DEFAULT_ASSUMPTIONS } from "@/lib/finance/profit";
import { DEFAULT_TERMS, commissionOn, orderFacts, partnerStatement, type Model, type Terms } from "@/lib/affiliate-terms";
import { isCountable } from "@/lib/finance/profit";
import { evaluateOffer, type BasketLine } from "@/lib/promotions";
import { parseReferralConfig } from "@/lib/customer-referral";
import { parseJourneyConfig } from "@/lib/journeys";
import { describeProposal } from "@/lib/agents/proposal-view";

async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> { const r = await q; return r.error ? [] : r.data ?? []; }
type Creator = { code: string; name: string; status: string; commission_bps: number | null; commission_model: Model | null; commission_fixed_pence: number | null; share_of_contribution_bps: number | null; discount_code: string | null };
const termsOf = (c: Creator): Terms => ({ ...DEFAULT_TERMS, model: c.commission_model ?? "percent", percentBps: c.commission_bps ?? 0, fixedPence: c.commission_fixed_pence ?? 0, shareOfContributionBps: c.share_of_contribution_bps ?? DEFAULT_TERMS.shareOfContributionBps });
const agreed = (c: Creator) => c.status === "agreed" || c.status === "active";

/** The Growth hub's data: approvals, configs, referral rewards, partner statements, simulator products. Read-only except the validated operations below. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const now = new Date();
    const [approvals, cfg, rewards, codes, creators, payouts, fin] = await Promise.all([
      soft<Record<string, unknown>>(db.from("ai_approvals").select("id,agent_key,title,action_type,action,action_hash,reason,expected_benefit,risk_level,created_at").eq("status", "proposed").order("created_at", { ascending: false }).limit(40)),
      soft<{ key: string; value: unknown }>(db.from("site_content").select("key,value").in("key", ["config.referrals", "config.journeys"])),
      soft<Record<string, unknown>>(db.from("referral_rewards").select("id,code,friend_email,status,friend_discount_pence,referrer_credit_pence,created_at,order_id").order("created_at", { ascending: false }).limit(100)),
      soft<{ code: string }>(db.from("referral_codes").select("code").limit(5000)),
      soft<Creator>(db.from("creators").select("code,name,status,commission_bps,commission_model,commission_fixed_pence,share_of_contribution_bps,discount_code").limit(500)),
      soft<{ creator_code: string; amount_pence: number; paid_on: string; note: string | null }>(db.from("partner_payouts").select("creator_code,amount_pence,paid_on,note").order("paid_on", { ascending: false }).limit(1000)),
      loadFinance(db, new Date(now.getTime() - 400 * 86_400_000).toISOString()),
    ]);
    const conf = new Map(cfg.map((r) => [r.key, r.value]));
    const referrals = parseReferralConfig(conf.get("config.referrals")); const journeys = parseJourneyConfig(conf.get("config.journeys"));
    const orders = fin.orders.filter(isCountable);
    const partners = creators.map((c) => {
      const t = termsOf(c); const facts = orders.filter((o) => o.creatorCode === c.code).map((o) => orderFacts(o, fin.costs, DEFAULT_ASSUMPTIONS));
      const st = partnerStatement(agreed(c) ? facts : [], t, now);
      const paid = payouts.filter((p) => p.creator_code === c.code).reduce((s, p) => s + p.amount_pence, 0);
      return { ...c, terms: t, orders: facts.length, netSalesPence: facts.reduce((s, f) => s + f.netPence, 0), statement: st, paidPence: paid, owedPence: Math.max(0, st.payablePence - paid), credited: agreed(c), payouts: payouts.filter((p) => p.creator_code === c.code).slice(0, 5) };
    });
    const byHandle = new Map<string, { handle: string; title: string; pricePence: number; costKnown: boolean }>();
    for (const v of fin.variants) { const cur = byHandle.get(v.handle); const known = fin.costs.some((c) => c.productHandle === v.handle); if (!cur || v.pricePence < cur.pricePence) byHandle.set(v.handle, { handle: v.handle, title: fin.titles[v.handle] ?? v.handle, pricePence: v.pricePence, costKnown: known }); }
    return NextResponse.json({
      approvals: approvals.map((a) => ({ id: a.id, agent: a.agent_key, title: a.title, type: a.action_type, hash: a.action_hash, reason: a.reason, benefit: a.expected_benefit, risk: a.risk_level, createdAt: a.created_at, view: describeProposal(a.action_type as string, (a.action ?? {}) as Record<string, unknown>) })),
      referrals: { config: referrals, codes: codes.length, rewards }, journeys, partners, products: [...byHandle.values()].sort((a, b) => a.title.localeCompare(b.title)), missingTables: fin.missingTables,
    });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null; const op = b?.op;
    const save = async (key: string, value: unknown) => { const { error } = await db.from("site_content").upsert({ key, value }, { onConflict: "key" }); return error; };
    if (op === "save_journeys") {
      const v = parseJourneyConfig(b?.config); if (await save("config.journeys", v)) return bad("Could not save.", 500);
      await audit(db, userId, "growth.journeys", "config.journeys", { ...v }); return NextResponse.json({ ok: true, config: v });
    }
    if (op === "save_referrals") {
      const v = parseReferralConfig(b?.config);
      if (v.enabled && v.approved) {
        // Safeguard: the programme can only go live if a real product with a recorded cost carries the combined friend offer and referrer credit above the margin floors.
        const fin = await loadFinance(db, new Date(Date.now() - 90 * 86_400_000).toISOString()); const day = new Date().toISOString().slice(0, 10);
        const tries: BasketLine[][] = [];
        for (const x of fin.variants) { const qty = Math.max(1, Math.ceil(v.minOrderPence / Math.max(1, x.pricePence))); tries.push([{ handle: x.handle, sku: x.sku, retailPence: x.pricePence, quantity: qty }]); }
        const verdicts = tries.map((t) => evaluateOffer({ kind: "amount", pence: v.friendOffPence + v.referrerCreditPence }, t, fin.costs, day, { rules: { minOrderPence: v.minOrderPence, maxAmountPence: 100_000 } }));
        if (!verdicts.some((x) => x.ok)) return bad(`Not switched on: no product with a recorded cost keeps its margin after the offer. ${verdicts.find((x) => x.reasons.length)?.reasons[0] ?? "Enter product costs first."}`, 409);
      }
      if (await save("config.referrals", v)) return bad("Could not save.", 500);
      await audit(db, userId, "growth.referrals", "config.referrals", { ...v }); return NextResponse.json({ ok: true, config: v });
    }
    if (op === "reward_decide") {
      const id = typeof b?.id === "string" ? b.id : ""; const d = b?.decision === "approved" ? "approved" : b?.decision === "rejected" ? "rejected" : null;
      if (!id || !d) return bad("Choose approve or reject.");
      const { data } = await db.from("referral_rewards").update({ status: d, decided_by: userId, decided_at: new Date().toISOString() }).eq("id", id).in("status", ["pending", "qualified"]).select("id").maybeSingle();
      if (!data) return bad("That reward has already been decided.", 409);
      await audit(db, userId, `growth.reward.${d}`, id); return NextResponse.json({ ok: true });
    }
    if (op === "partner_terms") {
      const code = typeof b?.code === "string" ? b.code : ""; const model = b?.model as Model;
      if (!["percent", "contribution", "fixed"].includes(model)) return bad("Choose a commission model.");
      const n = (v: unknown, hi: number) => (v === null || v === undefined || v === "" ? null : Number.isInteger(v) && (v as number) >= 0 && (v as number) <= hi ? (v as number) : NaN);
      const pct = n(b?.commissionBps, 3000), fixed = n(b?.fixedPence, 100000), share = n(b?.shareBps, 5000);
      if ([pct, fixed, share].some((x) => Number.isNaN(x))) return bad("A commission figure is out of range (percent up to 30%, share up to 50%, fixed up to £1,000).");
      const dc = typeof b?.discountCode === "string" && b.discountCode.trim() ? b.discountCode.trim().toUpperCase() : null; if (dc && !/^[A-Z0-9-]{4,30}$/.test(dc)) return bad("Discount code: 4 to 30 letters, numbers or hyphens.");
      const { data, error } = await db.from("creators").update({ commission_model: model, commission_bps: pct, commission_fixed_pence: fixed, share_of_contribution_bps: share, discount_code: dc }).eq("code", code).select("code").maybeSingle();
      if (error || !data) return bad("Could not save these terms.", 409);
      await audit(db, userId, "growth.partner_terms", code, { model, pct, fixed, share }); return NextResponse.json({ ok: true });
    }
    if (op === "record_payout") {
      const code = typeof b?.code === "string" ? b.code : ""; const amount = b?.amountPence; const paidOn = typeof b?.paidOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.paidOn) ? b.paidOn : null;
      if (!code || !Number.isInteger(amount) || (amount as number) <= 0 || !paidOn) return bad("Enter a payout amount and date.");
      const fin = await loadFinance(db, new Date(Date.now() - 400 * 86_400_000).toISOString());
      const { data: c } = await db.from("creators").select("code,status,commission_bps,commission_model,commission_fixed_pence,share_of_contribution_bps").eq("code", code).maybeSingle();
      if (!c || !agreed(c as Creator)) return bad("Only partners with agreed terms can be paid.", 409);
      const st = partnerStatement(fin.orders.filter(isCountable).filter((o) => o.creatorCode === code).map((o) => orderFacts(o, fin.costs, DEFAULT_ASSUMPTIONS)), termsOf(c as Creator), new Date());
      const { data: prior } = await db.from("partner_payouts").select("amount_pence").eq("creator_code", code); const paid = ((prior ?? []) as { amount_pence: number }[]).reduce((s, p) => s + p.amount_pence, 0);
      const owed = Math.max(0, st.payablePence - paid);
      if ((amount as number) > owed) return bad(`Only £${(owed / 100).toFixed(2)} is payable now (after the refund window, on orders with recorded costs).`, 409);
      const { error } = await db.from("partner_payouts").insert({ creator_code: code, amount_pence: amount, paid_on: paidOn, note: typeof b?.note === "string" ? b.note.slice(0, 300) : null, recorded_by: userId });
      if (error) return bad("Could not record the payout.", 500);
      await audit(db, userId, "growth.payout", code, { amount }); return NextResponse.json({ ok: true });
    }
    void commissionOn;
    return bad("Unknown operation.");
  });
}
