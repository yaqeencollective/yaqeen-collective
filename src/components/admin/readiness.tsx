"use client";

import { useState } from "react";
import { AdminScreen, Async, Empty, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { CHECKS, STAGES, type CheckId, type Readiness, type Stage } from "@/lib/readiness";

type Row = { handle: string; title: string; type: string; lifecycle: string; purchasable: boolean; variants: number; counted: number; photos: number; readiness: Readiness | null; blockers: string[] };

export function ReadinessScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<{ products: Row[] }>(token, "/api/admin/readiness");
  const [msg, setMsg] = useState("");
  async function save(handle: string, change: { stage?: Stage; checks?: Partial<Record<CheckId, boolean>>; notes?: string }) {
    const r = await adminFetch(token, "/api/admin/readiness", { method: "PUT", body: { handle, ...change } });
    setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save.");
    if (r.ok) await reload();
  }
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (data.products.length === 0 ? <Empty>No products yet.</Empty> : (
        <div>
          <p className="max-w-2xl text-meta text-silver">Internal only. A product can be switched on for sale only when every check is ticked and at least one variant has a counted quantity. A supplier replying never moves a product forward: only you do.</p>
          <p role="status" className="mt-4 min-h-6 text-meta text-silver">{msg}</p>
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {data.products.map((p) => (
              <li key={p.handle} className="py-5">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <span className="text-row font-medium text-white">{p.title}</span>
                  <span className="text-fine text-ash">{p.lifecycle === "live" && p.purchasable ? "On sale" : "Not on sale"} · {p.counted}/{p.variants} counted · {p.photos} photo{p.photos === 1 ? "" : "s"}</span>
                </div>
                <label className="mt-3 block text-meta text-silver">
                  Stage
                  <select value={p.readiness?.stage ?? "researching"} onChange={(e) => save(p.handle, { stage: e.target.value as Stage })} className="ml-3 h-10 rounded border border-line-strong bg-black px-2 text-meta text-white">
                    {STAGES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
                <fieldset className="mt-3">
                  <legend className="sr-only">Readiness checks for {p.title}</legend>
                  <ul className="grid gap-1 sm:grid-cols-2">
                    {CHECKS.map(([id, label]) => (
                      <li key={id}><label className="flex min-h-9 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={p.readiness?.checks[id] === true} onChange={(e) => save(p.handle, { checks: { [id]: e.target.checked } })} />{label}</label></li>
                    ))}
                  </ul>
                </fieldset>
                {p.blockers.length > 0 && !(p.lifecycle === "live" && p.purchasable) && <p className="mt-3 text-fine text-ash">Still needed: {p.blockers.join("; ")}.</p>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Async>
  );
}

export function ReadinessApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <ReadinessScreen token={token} />}</AdminScreen>;
}
