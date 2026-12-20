"use client";

import { useMemo, useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { field } from "./ui";
import { CHECKS, FOUNDER_STATUSES, STAGES, founderStatusLabel, type CheckId, type Commercial, type FounderStatus, type Readiness, type Stage } from "@/lib/readiness";

type Row = {
  handle: string; title: string; type: string | null; lifecycle: string; status: string; purchasable: boolean; private: boolean; founderStatus: FounderStatus;
  variants: number; counted: number; photos: number; retailPence: number | null; commercial: Commercial; margins: { retail: number | null; wholesale: number | null };
  readiness: Readiness | null; blockers: string[];
};
const pounds = (p?: number | null) => (typeof p === "number" ? (p / 100).toFixed(2) : "");
const pct = (n: number | null) => (n === null ? "needs a landed cost and a price" : `${n}%`);

/** The product pipeline: every product, current and future, in the founder's seven statuses. Nothing here is public; selling is switched on elsewhere, through the readiness gate. */
export function ReadinessScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<{ products: Row[] }>(token, "/api/admin/readiness");
  const [msg, setMsg] = useState("");
  const [filter, setFilter] = useState<FounderStatus | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("");
  const [draft, setDraft] = useState<Record<string, { supplier?: string; supplierNote?: string; wholesale?: string; landed?: string; weight?: string }>>({});

  async function save(handle: string, change: Record<string, unknown>) {
    const r = await adminFetch(token, "/api/admin/readiness", { method: "PUT", body: { handle, ...change } });
    setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save.");
    if (r.ok) await reload();
  }
  async function add() {
    const r = await adminFetch(token, "/api/admin/readiness", { method: "POST", body: { title: name, type: kind } });
    setMsg(r.ok ? "Private draft added. It is not public." : r.data.error ?? "Could not add.");
    if (r.ok) { setName(""); setKind(""); await reload(); }
  }
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: data?.products.length ?? 0 };
    for (const p of data?.products ?? []) c[p.founderStatus] = (c[p.founderStatus] ?? 0) + 1;
    return c;
  }, [data]);
  const shown = (data?.products ?? []).filter((p) => filter === "all" || p.founderStatus === filter);

  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (
        <div>
          <p className="max-w-2xl text-meta text-silver">Internal only. Prepare products privately, then publish when you are ready. A product can be switched on for sale only when every check is ticked and at least one variant has a counted quantity. Figures you type here are used exactly as entered: nothing is estimated.</p>
          <p role="status" className="mt-4 min-h-6 text-meta text-silver">{msg}</p>

          <div className="mt-2 flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
            {([["all", "All"], ...FOUNDER_STATUSES] as [string, string][]).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id as FounderStatus | "all")} className={btn(filter === id ? "primary" : "outline", "sm")}>{label} {counts[id] ?? 0}</button>
            ))}
          </div>

          <form className="mt-8 flex flex-wrap items-end gap-3 border-t border-line pt-6" onSubmit={(e) => { e.preventDefault(); void add(); }}>
            <label className="text-meta text-silver">New private draft<input className={`${field} mt-1 w-64`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Product name" /></label>
            <label className="text-meta text-silver">Type (optional)<input className={`${field} mt-1 w-44`} value={kind} onChange={(e) => setKind(e.target.value)} placeholder="e.g. Prayer mat" /></label>
            <button type="submit" className={btn("outline", "md")} disabled={name.trim().length < 2}>Add draft</button>
          </form>

          {shown.length === 0 ? <Empty>Nothing in this status.</Empty> : (
            <ul className="mt-6 divide-y divide-line border-t border-line">
              {shown.map((p) => {
                const d = draft[p.handle] ?? {};
                const isOpen = open === p.handle;
                return (
                  <li key={p.handle} className="py-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                      <span className="text-row font-medium text-white">{p.title}</span>
                      <span className="text-fine text-ash">{founderStatusLabel(p.founderStatus)}{p.private ? " · Private" : ""} · {p.lifecycle === "live" && p.purchasable ? "On sale" : "Not on sale"} · {p.counted}/{p.variants} counted · {p.photos} photo{p.photos === 1 ? "" : "s"}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <label className="text-meta text-silver">Stage
                        <select value={p.readiness?.stage ?? "researching"} onChange={(e) => save(p.handle, { stage: e.target.value as Stage })} className="ml-3 h-10 rounded border border-line-strong bg-black px-2 text-white">
                          {STAGES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                        </select>
                      </label>
                      <button type="button" className={btn("outline", "sm")} onClick={() => save(p.handle, { private: !p.private })}>{p.private ? "Make visible to the public" : "Hide from the public"}</button>
                      {p.status === "archived"
                        ? <button type="button" className={btn("outline", "sm")} onClick={() => save(p.handle, { status: "active" })}>Restore</button>
                        : <button type="button" className={btn("outline", "sm")} onClick={() => save(p.handle, { status: "archived" })}>Archive</button>}
                      <button type="button" className={btn("outline", "sm")} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : p.handle)}>{isOpen ? "Hide details" : "Supplier, costs and checks"}</button>
                    </div>
                    {isOpen && (
                      <div className="mt-4 space-y-5">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="text-meta text-silver">Supplier<input className={`${field} mt-1`} defaultValue={p.commercial.supplier ?? ""} onChange={(e) => setDraft((s) => ({ ...s, [p.handle]: { ...d, supplier: e.target.value } }))} /></label>
                          <label className="text-meta text-silver">Supplier note<input className={`${field} mt-1`} defaultValue={p.commercial.supplierNote ?? ""} onChange={(e) => setDraft((s) => ({ ...s, [p.handle]: { ...d, supplierNote: e.target.value } }))} /></label>
                          <label className="text-meta text-silver">Wholesale price, £ (private)<input inputMode="decimal" className={`${field} mt-1`} defaultValue={pounds(p.commercial.wholesalePence)} onChange={(e) => setDraft((s) => ({ ...s, [p.handle]: { ...d, wholesale: e.target.value } }))} /></label>
                          <label className="text-meta text-silver">Landed cost per unit, £ (from real quotes)<input inputMode="decimal" className={`${field} mt-1`} defaultValue={pounds(p.commercial.landedPence)} onChange={(e) => setDraft((s) => ({ ...s, [p.handle]: { ...d, landed: e.target.value } }))} /></label>
                        </div>
                        <p className="text-meta text-silver">Retail price {p.retailPence === null ? "not set (edit it under Products)" : `£${pounds(p.retailPence)}`} · retail margin {pct(p.margins.retail)} · wholesale margin {pct(p.margins.wholesale)}</p>
                        <label className="text-meta text-silver">Weight per unit, grams: the item with its own retail packaging, WITHOUT the outer postage mailer or box (real scale; needed for international delivery)<input inputMode="numeric" className={`${field} mt-1`} defaultValue={p.commercial.weightG ?? ""} onChange={(e) => setDraft((s) => ({ ...s, [p.handle]: { ...d, weight: e.target.value.replace(/\D/g, "") } }))} /></label>
                        <button type="button" className={btn("outline", "sm")} onClick={() => save(p.handle, { commercial: { supplier: d.supplier, supplierNote: d.supplierNote, wholesalePounds: d.wholesale, landedPounds: d.landed, ...(d.weight !== undefined && { weightG: d.weight }) } })}>Save supplier and costs</button>
                        <fieldset>
                          <legend className="sr-only">Readiness checks for {p.title}</legend>
                          <ul className="grid gap-1 sm:grid-cols-2">
                            {CHECKS.map(([id, label]) => (
                              <li key={id}><label className="flex min-h-9 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={p.readiness?.checks[id] === true} onChange={(e) => save(p.handle, { checks: { [id as CheckId]: e.target.checked } })} />{label}</label></li>
                            ))}
                          </ul>
                        </fieldset>
                        {p.blockers.length > 0 && !(p.lifecycle === "live" && p.purchasable) && <p className="text-fine text-ash">Still needed before sale: {p.blockers.join("; ")}.</p>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Async>
  );
}

export function ReadinessApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <ReadinessScreen token={token} />}</AdminScreen>;
}
