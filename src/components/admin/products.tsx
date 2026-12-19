"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, field } from "./ui";

type Variant = { id: string; title: string; sku: string | null; price_amount: number; compare_at_price: number | null; inventory_quantity: number | null };
type P = { handle: string; title: string; subtitle: string | null; summary: string | null; body: string | null; status: string; kind: string; featured: boolean; lifecycle: string; purchasable: boolean; product_variants: Variant[]; product_images: { id: string }[] };

export function ProductsScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<{ products: P[] }>(token, "/api/admin/catalogue");
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (data.products.length === 0 ? <Empty>No products in the database yet. Run the seed script first (docs/DATABASE.md).</Empty> : (
        <div>
          <p className="max-w-2xl text-meta text-silver">Edit what customers read and pay. Whether a product can be bought at all (live, purchasable, pre-order) is controlled under <a className="text-white underline underline-offset-4" href="/admin/launch">Ramadan launch</a>.</p>
          <ul className="mt-8 divide-y divide-line border-t border-line">
            {data.products.map((p) => (
              <li key={p.handle}>
                <button type="button" onClick={() => setOpen(open === p.handle ? null : p.handle)} aria-expanded={open === p.handle} className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left">
                  <span><span className="text-row font-medium text-white">{p.title}</span><span className="block text-fine text-ash">{p.status}{p.lifecycle !== "live" ? ` · ${p.lifecycle.replace("_", " ")}` : p.purchasable ? " · on sale" : " · not purchasable"} · {p.product_variants.length} variant{p.product_variants.length === 1 ? "" : "s"} · {p.product_images.length} photo{p.product_images.length === 1 ? "" : "s"}</span></span>
                  <span className="text-meta text-silver">{open === p.handle ? "Close" : "Edit"}</span>
                </button>
                {open === p.handle && <Editor key={p.handle} p={p} token={token} onSaved={reload} />}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Async>
  );
}

function Editor({ p, token, onSaved }: { p: P; token: string; onSaved: () => void }) {
  const [f, setF] = useState({ title: p.title, subtitle: p.subtitle ?? "", summary: p.summary ?? "", body: p.body ?? "", status: p.status, featured: p.featured });
  const [vs, setVs] = useState(p.product_variants.map((v) => ({ id: v.id, title: v.title, sku: v.sku ?? "", price: String(v.price_amount), compareAtPrice: v.compare_at_price === null ? "" : String(v.compare_at_price) })));
  const [msg, setMsg] = useState("");
  async function save() {
    setMsg("Saving…");
    const r = await adminFetch(token, "/api/admin/catalogue", { method: "PATCH", body: { handle: p.handle, ...f, variants: vs.map(({ id, sku, price, compareAtPrice }) => ({ id, sku, price, compareAtPrice: compareAtPrice === "" ? null : compareAtPrice })) } });
    setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) onSaved();
  }
  return (
    <form className="grid gap-6 pb-10 pt-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Title"><input required maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={field} /></Field>
        <Field label="Subtitle"><input maxLength={120} value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} className={field} /></Field>
        <Field label="Short description"><textarea rows={3} maxLength={600} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} className={`${field} h-auto py-2`} /></Field>
        <Field label="Full description"><textarea rows={3} maxLength={6000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className={`${field} h-auto py-2`} /></Field>
        <Field label="Status" hint="Draft and archived products are hidden from the shop."><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className="h-11 rounded border border-line-strong bg-black px-2 text-meta text-white"><option value="draft">Draft</option><option value="active">Published</option><option value="archived">Archived</option></select></Field>
        <label className="flex min-h-11 items-center gap-2 self-end text-meta text-silver"><input type="checkbox" checked={f.featured} onChange={(e) => setF({ ...f, featured: e.target.checked })} />Featured</label>
      </div>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Variants"><table className="w-full text-left text-meta"><caption className="sr-only">Variants</caption>
        <thead><tr className="border-b border-line text-fine text-ash"><th scope="col" className="py-2 pr-3 font-medium">Variant</th><th scope="col" className="px-3 font-medium">SKU</th><th scope="col" className="px-3 font-medium">Price (£)</th><th scope="col" className="px-3 font-medium">Compare-at (£)</th></tr></thead>
        <tbody className="divide-y divide-line">{vs.map((v, i) => (
          <tr key={v.id}><td className="py-2 pr-3 text-white">{v.title}</td>
            <td className="px-3 py-2"><input aria-label={`SKU for ${v.title}`} maxLength={40} value={v.sku} onChange={(e) => setVs(vs.map((x, n) => (n === i ? { ...x, sku: e.target.value } : x)))} className={`${field} w-40`} /></td>
            <td className="px-3 py-2"><input aria-label={`Price for ${v.title}`} required inputMode="decimal" value={v.price} onChange={(e) => setVs(vs.map((x, n) => (n === i ? { ...x, price: e.target.value } : x)))} className={`${field} w-28`} /></td>
            <td className="px-3 py-2"><input aria-label={`Compare-at price for ${v.title}`} inputMode="decimal" value={v.compareAtPrice} onChange={(e) => setVs(vs.map((x, n) => (n === i ? { ...x, compareAtPrice: e.target.value } : x)))} className={`${field} w-28`} /></td></tr>))}</tbody></table></div>
      <div className="flex items-center gap-4"><button type="submit" className={btn("primary", "sm")}>Save product</button><p role="status" className="text-meta text-silver">{msg}</p></div>
    </form>
  );
}

export function ProductsApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <ProductsScreen token={token} />}</AdminScreen>;
}
