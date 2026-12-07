"use client";

import { useMemo, useRef, useState } from "react";
import { btn } from "../ui/button";
import { Async, Empty, dateTime, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { field } from "./ui";
import { type CountRow, type ImportPlan, type StockStatus, STATUS_LABEL, SKU_PATTERN, parseCount, planImport, proposeSku, readiness, statusOf, toCsv } from "@/lib/stock-count";

type V = CountRow & { image: { url: string; alt: string } | null; available: number | null };
type Recent = { id: number; variant_id: string; before_qty: number | null; after_qty: number | null; delta: number | null; reason: string; note: string | null; actor: string; created_at: string };
type Draft = { count?: string; sku?: string };
type Filter = "all" | "uncounted" | "attention" | "off";

const TONE: Record<StockStatus, string> = { in: "text-silver", low: "text-gold", out: "text-white", uncounted: "text-white", not_for_sale: "text-ash" };
const FILTERS: [Filter, string][] = [["all", "All"], ["uncounted", "To count"], ["attention", "Low or out"], ["off", "Not on sale"]];

/** The founder's stock-count screen: one card per variant, count what is on the shelf, save everything in one go. Nothing is prefilled or guessed. */
export function StockCount({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<{ variants: V[] }>(token, "/api/admin/inventory");
  const recent = useAdminGet<{ recent: Recent[] }>(token, "/api/admin/inventory?recent=1");
  const [draft, setDraft] = useState<Record<string, Draft>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const rows = useMemo(() => data?.variants ?? [], [data]);
  const names = useMemo(() => new Map(rows.map((r) => [r.id, `${r.product} · ${r.variant}`])), [rows]);

  // What would be saved: only entries that differ from what is stored.
  const pending = useMemo(() => {
    const out: { variantId: string; count: number | null; sku: string | null }[] = [];
    for (const r of rows) {
      const d = draft[r.id]; if (!d) continue;
      const c = d.count !== undefined && d.count.trim() !== "" ? parseCount(d.count) : null;
      const s = d.sku !== undefined && d.sku.trim() !== "" && d.sku.trim().toLowerCase() !== (r.sku ?? "").toLowerCase() ? d.sku.trim() : null;
      const count = c !== null && c !== r.onHand ? c : null;
      if (count !== null || s !== null) out.push({ variantId: r.id, count, sku: s });
    }
    return out;
  }, [draft, rows]);
  const invalid = useMemo(() => new Set(rows.filter((r) => {
    const d = draft[r.id]; if (!d) return false;
    return (d.count !== undefined && d.count.trim() !== "" && parseCount(d.count) === null) || (d.sku !== undefined && d.sku.trim() !== "" && !SKU_PATTERN.test(d.sku.trim()));
  }).map((r) => r.id)), [draft, rows]);

  const ready = readiness(rows);
  const visible = rows.filter((r) => {
    const st = statusOf(r);
    if (filter === "uncounted" && st !== "uncounted") return false;
    if (filter === "attention" && st !== "low" && st !== "out") return false;
    if (filter === "off" && st !== "not_for_sale") return false;
    const needle = q.trim().toLowerCase();
    return !needle || `${r.product} ${r.variant} ${r.sku ?? ""}`.toLowerCase().includes(needle);
  });
  const groups = useMemo(() => { const m = new Map<string, V[]>(); for (const r of visible) m.set(r.handle, [...(m.get(r.handle) ?? []), r]); return [...m.values()]; }, [visible]);

  const set = (id: string, patch: Draft) => setDraft((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  async function save(list: { variantId: string; count: number | null; sku: string | null }[]) {
    setBusy(true); setMsg("Saving…");
    const r = await adminFetch<{ saved: number; failed: { variantId: string; error?: string }[]; counts: number; skus: number }>(token, "/api/admin/inventory", { method: "POST", body: { op: "bulk", rows: list.map((x) => ({ variantId: x.variantId, ...(x.count !== null ? { count: x.count } : {}), ...(x.sku !== null ? { sku: x.sku } : {}) })) } });
    setBusy(false);
    if (!r.ok) { setMsg(r.data.error ?? "Could not save. Nothing was changed."); return; }
    const failed = r.data.failed ?? [];
    setMsg(`Saved ${r.data.counts} count${r.data.counts === 1 ? "" : "s"}${r.data.skus ? ` and ${r.data.skus} SKU${r.data.skus === 1 ? "" : "s"}` : ""}.${failed.length ? ` ${failed.length} could not be saved: ${failed.slice(0, 3).map((f) => `${names.get(f.variantId) ?? "a variant"} (${f.error})`).join("; ")}${failed.length > 3 ? "…" : ""}` : ""}`);
    const keep = new Set(failed.map((f) => f.variantId));
    setDraft((d) => Object.fromEntries(Object.entries(d).filter(([id]) => keep.has(id))));
    setPlan(null); reload(); recent.reload();
  }

  function exportCsv() {
    const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `stock-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href);
    setMsg("Sheet downloaded. Fill in the counted column and import it.");
  }
  async function importCsv(f: File | undefined) {
    if (!f) return;
    if (f.size > 1_000_000) { setMsg("That file is too large."); return; }
    setPlan(planImport(await f.text(), rows)); setMsg("");
    if (file.current) file.current.value = "";
  }
  function suggestSkus() {
    const taken = new Set(rows.filter((r) => r.sku).map((r) => r.sku!.toLowerCase()));
    for (const d of Object.values(draft)) if (d.sku) taken.add(d.sku.toLowerCase());
    const next: Record<string, Draft> = { ...draft };
    let n = 0;
    for (const r of rows) if (!r.sku && !(draft[r.id]?.sku)) { next[r.id] = { ...next[r.id], sku: proposeSku(r.handle, r.variant, taken) }; n++; }
    setDraft(next); setMsg(n ? `${n} SKU${n === 1 ? "" : "s"} suggested. Edit any you like, then save.` : "Every variant already has a SKU.");
  }

  return (
    <div className="pb-28">
      <p role="status" className="min-h-6 text-meta text-silver">{msg}</p>
      <Async loading={loading} error={error} retry={reload}>
        {data && (rows.length === 0 ? <Empty>No products yet. Run the seed script (docs/DATABASE.md).</Empty> : (<>
          <section aria-labelledby="cnt-h">
            <h2 id="cnt-h" className="t-sub">Count your stock</h2>
            <p className="mt-2 max-w-2xl text-meta text-silver">Type how many you physically have. A variant cannot be bought until it has been counted, so nothing can oversell. Leave a box empty to change nothing.</p>
            <p className="tabular mt-4 text-meta text-white">{ready.counted} of {ready.sellable} sellable variants counted{ready.uncounted > 0 ? <span className="text-gold">{` · ${ready.uncounted} still to count`}</span> : ""}{ready.missingSku > 0 ? <span className="text-ash">{` · ${ready.missingSku} without a SKU`}</span> : ""}</p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <label className="sr-only" htmlFor="cnt-q">Search products, variants or SKUs</label>
              <input id="cnt-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className={`${field} max-w-[14rem]`} />
              <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Filter">
                {FILTERS.map(([k, l]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={`min-h-11 shrink-0 rounded-full border px-4 text-meta ${filter === k ? "border-white bg-white text-black" : "border-line-strong text-silver hover:text-white"}`}>{l}</button>)}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" onClick={exportCsv} className={btn("outline", "sm")}>Export sheet (CSV)</button>
              <button type="button" onClick={() => file.current?.click()} className={btn("outline", "sm")}>Import sheet</button>
              <button type="button" onClick={suggestSkus} className={btn("outline", "sm")}>Suggest missing SKUs</button>
              <input ref={file} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-label="Choose a CSV file to import" onChange={(e) => importCsv(e.target.files?.[0])} />
            </div>

            {plan && (
              <div className="mt-6 border border-line p-4" role="region" aria-label="Import preview">
                <h3 className="text-row font-medium text-white">Import preview</h3>
                {plan.error ? <p className="mt-2 text-meta text-gold">{plan.error}</p> : (<>
                  <p className="mt-2 text-meta text-silver">{plan.changes.length} to change, {plan.unchanged} already correct, {plan.skipped.length} skipped. Nothing is saved until you confirm.</p>
                  {plan.changes.length > 0 && <ul className="mt-3 grid gap-1 text-meta">{plan.changes.slice(0, 40).map((c) => <li key={c.variantId} className="text-silver"><span className="text-white">{c.label}</span>{c.countAfter !== undefined && <span className="tabular">{` · ${c.countBefore ?? "not counted"} → ${c.countAfter}`}</span>}{c.skuAfter && <span>{` · SKU ${c.skuAfter}`}</span>}</li>)}{plan.changes.length > 40 && <li className="text-ash">and {plan.changes.length - 40} more</li>}</ul>}
                  {plan.skipped.length > 0 && <ul className="mt-3 grid gap-1 text-fine text-ash">{plan.skipped.slice(0, 8).map((s) => <li key={s.line}>Line {s.line}: {s.reason}</li>)}{plan.skipped.length > 8 && <li>and {plan.skipped.length - 8} more</li>}</ul>}
                </>)}
                <div className="mt-4 flex gap-3">
                  {!plan.error && plan.changes.length > 0 && <button type="button" disabled={busy} onClick={() => save(plan.changes.map((c) => ({ variantId: c.variantId, count: c.countAfter ?? null, sku: c.skuAfter ?? null })))} className={btn("primary", "sm")}>{busy ? "Saving…" : `Apply ${plan.changes.length} change${plan.changes.length === 1 ? "" : "s"}`}</button>}
                  <button type="button" onClick={() => setPlan(null)} className={btn("outline", "sm")}>Cancel</button>
                </div>
              </div>
            )}

            {groups.length === 0 ? <div className="mt-8"><Empty>Nothing matches.</Empty></div> : (
              <div className="mt-8 grid gap-10">
                {groups.map((g) => (
                  <section key={g[0].handle} aria-label={g[0].product}>
                    <div className="flex items-center gap-4">
                      {g[0].image ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={g[0].image.url} alt="" width={64} height={80} loading="lazy" className="h-20 w-16 shrink-0 object-cover" /> : <div className="h-20 w-16 shrink-0 bg-obsidian" aria-hidden />}
                      <div><h3 className="text-row font-medium text-white">{g[0].product}</h3><p className="text-fine text-ash">{g.length} variant{g.length === 1 ? "" : "s"}</p></div>
                    </div>
                    <ul className="mt-3 divide-y divide-line border-t border-line">
                      {g.map((r) => {
                        const st = statusOf(r); const d = draft[r.id]; const bad = invalid.has(r.id);
                        return (
                          <li key={r.id} className="grid gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_11rem_8rem] sm:items-center">
                            <div className="min-w-0">
                              <p className="text-meta font-medium text-white">{r.variant}</p>
                              <p className={`text-fine ${TONE[st]}`}>{STATUS_LABEL[st]}{r.onHand !== null ? <span className="tabular">{` · on hand ${r.onHand}${r.reserved ? `, ${r.reserved} held` : ""}`}</span> : ""}{!r.sellable ? ` (${r.lifecycle.replace("_", " ")})` : ""}</p>
                            </div>
                            <label className="grid gap-1 text-fine text-ash">SKU
                              <input value={d?.sku ?? r.sku ?? ""} maxLength={40} onChange={(e) => set(r.id, { sku: e.target.value })} aria-label={`SKU for ${r.product} ${r.variant}`} className={`${field} ${d?.sku && !SKU_PATTERN.test(d.sku.trim()) ? "border-gold" : ""}`} />
                            </label>
                            <label className="grid gap-1 text-fine text-ash">Counted
                              <input inputMode="numeric" pattern="[0-9]*" value={d?.count ?? ""} placeholder={r.onHand === null ? "How many?" : String(r.onHand)} onChange={(e) => set(r.id, { count: e.target.value.replace(/[^\d]/g, "").slice(0, 6) })} aria-label={`Counted stock for ${r.product} ${r.variant}`} aria-invalid={bad || undefined} className={`${field} tabular ${bad ? "border-gold" : ""}`} />
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </section>

          <section className="mt-16" aria-labelledby="hist-h">
            <h2 id="hist-h" className="t-sub">Recent changes</h2>
            <Async loading={recent.loading} error={recent.error}>
              {recent.data && (recent.data.recent.length === 0 ? <div className="mt-4"><Empty>No stock changes yet. Every count, sale, return and correction is recorded here.</Empty></div> : (
                <ul className="mt-4 divide-y divide-line border-t border-line">
                  {recent.data.recent.map((l) => (
                    <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3 text-meta">
                      <span className="text-white">{names.get(l.variant_id) ?? "Variant"}</span>
                      <span className="tabular text-silver">{l.after_qty === null ? "not tracked" : `${l.before_qty ?? "not counted"} → ${l.after_qty}`} · {l.reason}</span>
                      <span className="text-fine text-ash">{dateTime(l.created_at)}</span>
                    </li>
                  ))}
                </ul>
              ))}
            </Async>
          </section>

          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-black/95 px-[var(--pad)] py-3 backdrop-blur-sm" role="region" aria-label="Save counts" hidden={pending.length === 0 && invalid.size === 0}>
            <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4">
              <p className="text-meta text-silver" aria-live="polite">{invalid.size > 0 ? <span className="text-gold">Check {invalid.size} highlighted box{invalid.size === 1 ? "" : "es"}.</span> : `${pending.length} change${pending.length === 1 ? "" : "s"} to save`}</p>
              <div className="flex gap-3">
                <button type="button" onClick={() => setDraft({})} className={btn("outline", "sm")}>Clear</button>
                <button type="button" disabled={busy || pending.length === 0 || invalid.size > 0} onClick={() => save(pending)} className={btn("primary", "sm")}>{busy ? "Saving…" : "Save all"}</button>
              </div>
            </div>
          </div>
        </>))}
      </Async>
    </div>
  );
}
