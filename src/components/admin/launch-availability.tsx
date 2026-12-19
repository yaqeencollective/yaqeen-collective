"use client";

import { useState } from "react";
import { adminFetch, type AdminProduct, type LaunchData } from "./api";
import { Table, Td } from "./ui";

const LIFECYCLES = [["concept", "Concept"], ["coming_soon", "Coming soon"], ["launching_soon", "Launching soon"], ["live", "Live"]] as const;

export function Availability({ data, token, reload }: { data: LaunchData; token: string; reload: () => Promise<void> }) {
  const [msg, setMsg] = useState("");
  async function patch(p: AdminProduct, change: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    const r = await adminFetch(token, "/api/admin/products", { method: "PATCH", body: { handle: p.handle, ...change } });
    setMsg(r.ok ? `${p.title}: saved.` : r.data.error ?? "Could not save."); if (r.ok) await reload();
  }
  return (
    <div>
      <h2 className="t-sub">Availability switches</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">A product can be bought only when it is <strong className="font-medium text-white">Live</strong> and <strong className="font-medium text-white">Purchasable</strong>. Coming soon and launching soon products never read as sold out and cannot be paid for. Pre-order exists only where you switch it on.</p>
      <p role="status" className="mt-4 min-h-6 text-meta text-silver">{msg}</p>
      <div className="mt-4">
        <Table caption="Product availability" head={["Product", "Lifecycle", "Purchasable", "Pre-order", "Low stock at", "Stock"]}>
          {data.products.map((p) => (
            <tr key={p.handle}>
              <Td><span className="font-medium text-white">{p.title}</span><span className="block text-fine text-ash">{p.type}{p.preview ? " · concept imagery" : ""}</span></Td>
              <Td><select aria-label={`Lifecycle for ${p.title}`} value={p.lifecycle} onChange={(e) => patch(p, { lifecycle: e.target.value, ...(e.target.value !== "live" ? { purchasable: false } : {}) }, e.target.value === "live" ? `Make ${p.title} live? It becomes visible as in stock only when Purchasable is also on.` : undefined)} className="h-9 rounded border border-line-strong bg-black px-2 text-meta text-white">{LIFECYCLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Td>
              <Td><input type="checkbox" aria-label={`Purchasable: ${p.title}`} checked={p.purchasable} disabled={p.lifecycle !== "live"} onChange={(e) => patch(p, { purchasable: e.target.checked }, e.target.checked ? `Allow customers to pay for ${p.title}? Check price, stock and delivery first.` : undefined)} /></Td>
              <Td><input type="checkbox" aria-label={`Pre-order: ${p.title}`} checked={p.preorderEnabled} disabled={p.lifecycle !== "live"} onChange={(e) => patch(p, { preorderEnabled: e.target.checked }, e.target.checked ? `Switch on pre-orders for ${p.title}? Stock is not reduced for pre-orders.` : undefined)} /></Td>
              <Td className="tabular">{p.lowStockThreshold}</Td>
              <Td className="tabular">{p.tracked ? p.stock : "Not tracked"}</Td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}
