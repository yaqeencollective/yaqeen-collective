"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { Field, Table, Td, field, money, pounds, toPence } from "./ui";
import type { Post } from "./acquisition";

type Entry = { id: string; creator_id: string; order_id: string; rate_bps: number; base_pence: number; commission_pence: number; paid_pence: number; status: string; flags: string[]; paid_on: string | null; paid_ref: string | null };
type Terms = { id: string; creator_id: string; commission_bps: number; window_days: number; discount_code: string | null; status: string };
type Gift = { id: string; creator_id: string; items: { handle: string; quantity: number }[]; product_cost_pence: number | null; packaging_pence: number | null; delivery_pence: number | null; inventory_checked: boolean; reason: string; status: string };
type Data = {
  ready: boolean; entries: Entry[]; terms: Terms[]; gifts: Gift[]; creators: { id: string; name: string; code: string }[];
  budget: { monthly_cap_pence: number | null; per_gift_cap_pence: number | null; per_creator_cap_pence: number | null } | null;
  summary: Record<string, { orders: number; revenuePence: number; pendingPence: number; approvedPence: number; paidPence: number; clawbackPence: number }>;
};
const URL = "/api/admin/affiliates";
const names = (d: Data) => new Map(d.creators.map((c) => [c.id, c.name]));

export function Affiliates({ token, busy, post }: { token: string; busy: boolean; post: Post }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, URL);
  const act = async (body: unknown, ok: string) => { const r = await post(body, ok, URL); if (r.ok) reload(); return r; };
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && !data.ready && <p className="max-w-2xl text-row text-white">The affiliate tables are not in this database yet (database update 022).</p>}
      {data && data.ready && <AffiliatesBody d={data} busy={busy} act={act} />}
    </Async>
  );
}

function AffiliatesBody({ d, busy, act }: { d: Data; busy: boolean; act: (b: unknown, ok: string) => Promise<{ ok: boolean; data: Record<string, unknown> }> }) {
  const n = names(d);
  const [t, setT] = useState({ creatorId: "", commissionPct: "", windowDays: "30", discountCode: "" });
  return (
    <section aria-labelledby="ac-af" className="grid gap-10">
      <div>
        <h2 id="ac-af" className="t-sub">Affiliates and commission</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Commission is worked out on goods only (not postage), after discounts and refunds, once per order. New entries wait for your approval; flagged ones need a closer look. You pay by hand and record it here. Nothing is paid automatically. A creator who earns commission must disclose it to their audience.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={async () => { const r = await act({ op: "commission.sync" }, "Ledger updated."); if (r.ok) alert(`${r.data.inserted} new, ${r.data.adjusted} adjusted, ${(r.data.skipped as unknown[]).length} not eligible. Owed back after refunds: ${money(r.data.owedBackPence as number)}.`); }}>Update from orders</button>
          <p className="text-fine text-ash">The link window is enforced by the referral cookie (30 days). Orders are matched from the paid-order record.</p>
        </div>
      </div>
      <div>
        <h3 className="text-meta font-medium text-white">Terms</h3>
        {d.terms.length === 0 ? <Empty>No terms yet. Propose the rate you agreed in writing, then approve it.</Empty> : (
          <Table head={["Creator", "Rate", "Window", "Code", "Status", ""]} caption="Affiliate terms">
            {d.terms.map((x) => (
              <tr key={x.id}><Td className="text-white">{n.get(x.creator_id) ?? "Unknown"}</Td><Td className="tabular">{x.commission_bps / 100}%</Td><Td className="tabular">{x.window_days} days</Td><Td>{x.discount_code ?? "none"}</Td><Td>{x.status}</Td>
                <Td>{x.status === "proposed" && <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => confirm("Approve these terms? Check they match what was agreed in writing.") && act({ op: "terms.approve", id: x.id, acknowledge: true }, "Terms approved.")}>Approve</button>}{x.status === "approved" && <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => act({ op: "terms.end", id: x.id }, "Terms ended.")}>End</button>}</Td></tr>
            ))}
          </Table>
        )}
        <form className="mt-6 grid max-w-3xl gap-4 sm:grid-cols-4 sm:items-end" onSubmit={async (e) => { e.preventDefault(); const r = await act({ op: "terms.propose", ...t }, "Terms proposed. Approve them once agreed."); if (r.ok) setT({ ...t, commissionPct: "", discountCode: "" }); }}>
          <Field label="Creator"><select required value={t.creatorId} onChange={(e) => setT({ ...t, creatorId: e.target.value })} className={field}><option value="">Choose</option>{d.creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Commission (%)"><input required inputMode="decimal" value={t.commissionPct} onChange={(e) => setT({ ...t, commissionPct: e.target.value })} className={field} /></Field>
          <Field label="Window (days)"><input inputMode="numeric" value={t.windowDays} onChange={(e) => setT({ ...t, windowDays: e.target.value })} className={field} /></Field>
          <Field label="Discount code (optional)"><input value={t.discountCode} onChange={(e) => setT({ ...t, discountCode: e.target.value })} className={field} /></Field>
          <div><button type="submit" disabled={busy} className={btn("primary", "sm")}>Propose terms</button></div>
        </form>
      </div>
      <div>
        <h3 className="text-meta font-medium text-white">Commission ledger</h3>
        {d.entries.length === 0 ? <Empty>No commission yet. Entries appear after a creator&apos;s link leads to a paid order and you press Update from orders.</Empty> : (
          <Table head={["Creator", "Goods", "Rate", "Commission", "Status", ""]} caption="Commission entries">
            {d.entries.map((e) => (
              <tr key={e.id}>
                <Td className="text-white">{n.get(e.creator_id) ?? "Unknown"}{e.flags.length ? <span className="block text-fine text-gold">Check: {e.flags.join(", ").replaceAll("_", " ")}</span> : null}</Td>
                <Td className="tabular">{money(e.base_pence)}</Td><Td className="tabular">{e.rate_bps / 100}%</Td><Td className="tabular">{money(e.commission_pence)}{e.paid_pence > e.commission_pence ? <span className="block text-fine text-gold">Overpaid by {money(e.paid_pence - e.commission_pence)}: recover or offset</span> : null}</Td>
                <Td>{e.status}{e.paid_on ? <span className="block text-fine text-ash">{dateShort(e.paid_on)} · {e.paid_ref}</span> : null}</Td>
                <Td><div className="flex flex-wrap gap-2">
                  {e.status === "pending" && <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => act({ op: "commission.approve", id: e.id, acknowledgeFlags: e.flags.length ? confirm(`Flagged: ${e.flags.join(", ")}. Have you checked it?`) : false }, "Approved.")}>Approve</button>}
                  {e.status === "approved" && <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => { const ref = prompt("Payment reference (from your bank)"); const day = ref && prompt("Date paid (YYYY-MM-DD)", new Date().toISOString().slice(0, 10)); if (ref && day) act({ op: "commission.mark_paid", id: e.id, paidOn: day, paidRef: ref }, "Recorded as paid."); }}>I paid it</button>}
                  {["pending", "approved"].includes(e.status) && <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => confirm("Void this entry?") && act({ op: "commission.void", id: e.id }, "Voided.")}>Void</button>}
                </div></Td>
              </tr>
            ))}
          </Table>
        )}
        {Object.keys(d.summary).length > 0 && (
          <ul className="mt-4 grid gap-1 text-fine text-silver">{Object.entries(d.summary).map(([id, s]) => <li key={id}>{n.get(id) ?? "Unknown"}: {s.orders} orders, goods {money(s.revenuePence)}, awaiting approval {money(s.pendingPence)}, owed {money(s.approvedPence)}, paid {money(s.paidPence)}{s.clawbackPence ? `, to recover ${money(s.clawbackPence)}` : ""}</li>)}</ul>
        )}
      </div>
      <Rights d={d} busy={busy} act={act} />
    </section>
  );
}

function Rights({ d, busy, act }: { d: Data; busy: boolean; act: (b: unknown, ok: string) => Promise<{ ok: boolean; data: Record<string, unknown> }> }) {
  const [f, setF] = useState({ creatorId: "", description: "", canRepost: false, canWebsite: false, canEdit: false, canAds: false, canReuse: false, agreementRef: "", grantedOn: "", expiresOn: "" });
  return (
    <div>
      <h3 className="text-meta font-medium text-white">Record content permission</h3>
      <p className="mt-1 max-w-2xl text-fine text-ash">Permission to use a creator&apos;s content is separate from the gift or the commission. Nothing is assumed: every box starts off, and ticking one needs the agreement reference and date.</p>
      <form className="mt-3 grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const r = await act({ op: "rights.add", ...f }, "Permission recorded."); if (r.ok) setF({ ...f, description: "", agreementRef: "" }); }}>
        <Field label="Creator"><select required value={f.creatorId} onChange={(e) => setF({ ...f, creatorId: e.target.value })} className={field}><option value="">Choose</option>{d.creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="What it covers"><input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className={field} maxLength={200} /></Field>
        <fieldset className="flex flex-wrap gap-4 text-meta text-silver sm:col-span-2"><legend className="sr-only">Permissions</legend>
          {([["canRepost", "Repost"], ["canWebsite", "Website"], ["canEdit", "Edit"], ["canAds", "Paid ads"], ["canReuse", "Reuse"]] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />{l}</label>)}
        </fieldset>
        <Field label="Agreement reference"><input value={f.agreementRef} onChange={(e) => setF({ ...f, agreementRef: e.target.value })} className={field} maxLength={300} /></Field>
        <Field label="Given on"><input type="date" value={f.grantedOn} onChange={(e) => setF({ ...f, grantedOn: e.target.value })} className={field} /></Field>
        <Field label="Expires (optional)"><input type="date" value={f.expiresOn} onChange={(e) => setF({ ...f, expiresOn: e.target.value })} className={field} /></Field>
        <div><button type="submit" disabled={busy} className={btn("primary", "sm")}>Record</button></div>
      </form>
    </div>
  );
}

export function Gifting({ token, busy, post }: { token: string; busy: boolean; post: Post }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, URL);
  const act = async (body: unknown, ok: string) => { const r = await post(body, ok, URL); if (r.ok) reload(); return r; };
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && !data.ready && <p className="max-w-2xl text-row text-white">The gifting tables are not in this database yet (database update 022).</p>}
      {data && data.ready && <GiftingBody d={data} busy={busy} act={act} />}
    </Async>
  );
}

function GiftingBody({ d, busy, act }: { d: Data; busy: boolean; act: (b: unknown, ok: string) => Promise<{ ok: boolean; data: Record<string, unknown> }> }) {
  const n = names(d);
  const b = d.budget;
  const [lim, setLim] = useState({ m: pounds(b?.monthly_cap_pence), g: pounds(b?.per_gift_cap_pence), c: pounds(b?.per_creator_cap_pence) });
  const [g, setG] = useState({ creatorId: "", handle: "", quantity: "1", packaging: "", delivery: "", reason: "", opportunity: "" });
  const total = (x: Gift) => (x.product_cost_pence == null || x.packaging_pence == null || x.delivery_pence == null ? null : x.product_cost_pence + x.packaging_pence + x.delivery_pence);
  return (
    <section aria-labelledby="ac-gf" className="grid gap-10">
      <div>
        <h2 id="ac-gf" className="t-sub">Gifting</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Gifts are unconditional: never in return for a post or a review. Costs come from your own cost entries; a missing cost is flagged and blocks approval, never treated as zero. Limits start empty, so nothing can be approved until you set them.</p>
      </div>
      <form className="grid max-w-3xl gap-4 sm:grid-cols-4 sm:items-end" onSubmit={async (e) => { e.preventDefault(); await act({ op: "budget.set", monthlyPence: toPence(lim.m), perGiftPence: toPence(lim.g), perCreatorPence: toPence(lim.c) }, "Limits saved."); }}>
        <Field label="Monthly limit (£)"><input inputMode="decimal" value={lim.m} onChange={(e) => setLim({ ...lim, m: e.target.value })} className={field} /></Field>
        <Field label="Per gift (£)"><input inputMode="decimal" value={lim.g} onChange={(e) => setLim({ ...lim, g: e.target.value })} className={field} /></Field>
        <Field label="Per creator (£)"><input inputMode="decimal" value={lim.c} onChange={(e) => setLim({ ...lim, c: e.target.value })} className={field} /></Field>
        <div><button type="submit" disabled={busy} className={btn("primary", "sm")}>Save limits</button></div>
      </form>
      {d.gifts.length === 0 ? <Empty>No gift proposals.</Empty> : (
        <Table head={["Creator", "Items", "Cost", "Why", "Status", ""]} caption="Gift proposals">
          {d.gifts.map((x) => (
            <tr key={x.id}>
              <Td className="text-white">{n.get(x.creator_id) ?? "Unknown"}</Td><Td>{x.items.map((i) => `${i.quantity} × ${i.handle}`).join(", ")}</Td>
              <Td className="tabular">{money(total(x))}{total(x) == null ? <span className="block text-fine text-gold">A cost is missing</span> : null}{!x.inventory_checked ? <span className="block text-fine text-gold">Stock not confirmed</span> : null}</Td>
              <Td className="max-w-xs text-fine text-silver">{x.reason}</Td><Td>{x.status}</Td>
              <Td>{x.status === "proposed" && <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} className={btn("primary", "sm")} onClick={() => confirm("This gift carries no condition to post, review or tag. Approve it?") && act({ op: "gift.approve", id: x.id, acknowledgeNoStrings: true }, "Gift approved. Nothing has been sent.")}>Approve</button>
                <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => act({ op: "gift.reject", id: x.id }, "Rejected.")}>Reject</button>
              </div>}</Td>
            </tr>
          ))}
        </Table>
      )}
      <form className="grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const r = await act({ op: "gift.propose", creatorId: g.creatorId, items: [{ handle: g.handle, quantity: Number(g.quantity) }], packagingPence: toPence(g.packaging), deliveryPence: toPence(g.delivery), reason: g.reason, opportunity: g.opportunity || null }, "Proposal saved."); if (r.ok) setG({ ...g, handle: "", reason: "", opportunity: "" }); }}>
        <h3 className="t-sub sm:col-span-2">Propose a gift</h3>
        <Field label="Creator"><select required value={g.creatorId} onChange={(e) => setG({ ...g, creatorId: e.target.value })} className={field}><option value="">Choose</option>{d.creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Product handle" hint="e.g. the handle in the product link"><input required value={g.handle} onChange={(e) => setG({ ...g, handle: e.target.value })} className={field} /></Field>
        <Field label="Quantity"><input required inputMode="numeric" value={g.quantity} onChange={(e) => setG({ ...g, quantity: e.target.value })} className={field} /></Field>
        <Field label="Packaging (£)"><input inputMode="decimal" value={g.packaging} onChange={(e) => setG({ ...g, packaging: e.target.value })} className={field} /></Field>
        <Field label="Delivery (£)"><input inputMode="decimal" value={g.delivery} onChange={(e) => setG({ ...g, delivery: e.target.value })} className={field} /></Field>
        <div className="sm:col-span-2"><Field label="Why this gift"><input required minLength={5} value={g.reason} onChange={(e) => setG({ ...g, reason: e.target.value })} className={field} maxLength={500} /></Field></div>
        <div className="sm:col-span-2"><Field label="What you hope to learn (optional)"><input value={g.opportunity} onChange={(e) => setG({ ...g, opportunity: e.target.value })} className={field} maxLength={500} /></Field></div>
        <div><button type="submit" disabled={busy} className={btn("primary", "sm")}>Save proposal</button></div>
      </form>
    </section>
  );
}
