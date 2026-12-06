"use client";

import { useState } from "react";
import type { GiftBox, GiftPreset, PresetItem } from "@/lib/gifts/types";
import { btn } from "../ui/button";
import { adminFetch, type LaunchData } from "./api";
import { Field, Save, field, pounds, toPence } from "./ui";

type Props = { data: LaunchData; token: string; reload: () => Promise<void> };
const CATS = ["quran", "prayer_mat", "kufi", "shemagh", "thobe", "djellaba", "hijab", "abaya"];

async function put(token: string, kind: string, value: unknown) { return adminFetch(token, "/api/admin/gifts", { method: "PUT", body: { kind, value } }); }

export function Gifting({ data, token, reload }: Props) {
  const g = data.gifts;
  return (
    <div className="space-y-14">
      <Master on={g.purchasingEnabled} tiers={g.tiers} token={token} reload={reload} />
      <section aria-labelledby="gb-boxes">
        <h2 id="gb-boxes" className="t-sub">Boxes</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Capacity is measured in pack units; each product has its own pack size. Keep &ldquo;Measured&rdquo; off until you have checked a real sample, and leave &ldquo;Purchasable&rdquo; off until the box can be fulfilled.</p>
        <div className="mt-6 divide-y divide-line border-y border-line">{g.boxes.map((b) => <BoxForm key={b.id} box={b} token={token} reload={reload} />)}<BoxForm token={token} reload={reload} /></div>
      </section>
      <section aria-labelledby="gb-presets">
        <h2 id="gb-presets" className="t-sub">Curated boxes</h2>
        <div className="mt-6 divide-y divide-line border-y border-line">{g.presets.map((p) => <PresetForm key={p.key} preset={p} boxes={g.boxes} data={data} token={token} reload={reload} />)}<PresetForm boxes={g.boxes} data={data} token={token} reload={reload} /></div>
      </section>
    </div>
  );
}

function Master({ on, tiers, token, reload }: { on: boolean; tiers: { minItems: number; percent: number }[]; token: string; reload: () => Promise<void> }) {
  const [msg, setMsg] = useState(""); const [t, setT] = useState(tiers.map((x) => `${x.minItems}:${x.percent}`).join(", ")); const [busy, setBusy] = useState(false);
  async function toggle() {
    const next = !on;
    if (next && !window.confirm("Switch gift box purchasing ON? Customers will be able to pay for boxes whose pieces are all live and purchasable. Check prices, stock, packaging and delivery first.")) return;
    const r = await put(token, "settings", { purchasingEnabled: next }); setMsg(r.ok ? (next ? "Gift box purchasing is ON." : "Gift box purchasing is OFF.") : r.data.error ?? "Could not save."); if (r.ok) await reload();
  }
  async function saveTiers() {
    setBusy(true);
    const parsed = t.split(",").map((s) => s.trim()).filter(Boolean).map((s) => { const [a, b] = s.split(":"); return { minItems: Number(a), percent: Number(b) }; });
    const r = await put(token, "settings", { tiers: parsed }); setBusy(false); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) await reload();
  }
  return (
    <section aria-labelledby="gm">
      <h2 id="gm" className="t-sub">Gift box purchasing</h2>
      <div className="mt-5 flex flex-wrap items-center gap-5">
        <p className="text-row text-white">{on ? "On" : "Off"}</p>
        <button type="button" onClick={toggle} className={btn(on ? "outline" : "primary", "sm")}>{on ? "Switch off" : "Switch on"}</button>
        <p role="status" className="text-meta text-silver">{msg}</p>
      </div>
      <p className="mt-3 max-w-2xl text-meta text-silver">While this is off, customers can build a box and join the early access list, but nothing can be paid for. It is off until you switch it on here.</p>
      <div className="mt-8 grid max-w-xl gap-3">
        <Field label="Bundle savings (pieces:percent, comma separated)" hint="Example: 3:5, 5:10 means 5% off from 3 pieces and 10% from 5. Leave empty for no saving. A saving is shown only when it is set here."><input value={t} onChange={(e) => setT(e.target.value)} className={field} placeholder="none" /></Field>
        <Save busy={busy} msg="" onClick={saveTiers} label="Save savings" />
      </div>
    </section>
  );
}

function BoxForm({ box, token, reload }: { box?: GiftBox; token: string; reload: () => Promise<void> }) {
  const [f, setF] = useState({ id: box?.id ?? "", title: box?.title ?? "", blurb: box?.blurb ?? "", price: pounds(box?.pricePence ?? 0), cap: String(box?.capacityUnits ?? ""), max: box?.maxItems != null ? String(box.maxItems) : "", purchasable: box?.purchasable ?? false, measured: box?.measured ?? false });
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: "id" | "title" | "blurb" | "price" | "cap" | "max") => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setBusy(true);
    const r = await put(token, "box", { id: f.id, title: f.title, blurb: f.blurb, pricePence: toPence(f.price) ?? 0, capacityUnits: Number(f.cap), maxItems: f.max === "" ? null : Number(f.max), purchasable: f.purchasable, measured: f.measured });
    setBusy(false); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) await reload();
  }
  return (
    <details className="py-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-row font-medium text-white">{box ? box.title : "Add a box"}<span className="text-meta font-normal text-silver">{box ? `${box.capacityUnits} units${box.measured ? "" : ", not measured"}` : ""}</span></summary>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Id" hint="Lowercase, no spaces"><input value={f.id} onChange={set("id")} disabled={Boolean(box)} className={field} /></Field>
        <Field label="Name"><input value={f.title} onChange={set("title")} className={field} /></Field>
        <Field label="Capacity (pack units)"><input inputMode="numeric" value={f.cap} onChange={set("cap")} className={field} /></Field>
        <Field label="Max pieces"><input inputMode="numeric" value={f.max} onChange={set("max")} className={field} /></Field>
        <Field label="Box price (£)" hint="Packaging only"><input inputMode="decimal" value={f.price} onChange={set("price")} className={field} /></Field>
        <div className="sm:col-span-2"><Field label="Description"><input value={f.blurb} onChange={set("blurb")} className={field} /></Field></div>
        <div className="flex flex-col justify-end gap-2 text-meta text-silver"><label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={f.measured} onChange={(e) => setF({ ...f, measured: e.target.checked })} />Measured against a real sample</label><label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={f.purchasable} onChange={(e) => setF({ ...f, purchasable: e.target.checked })} />Purchasable</label></div>
      </div>
      <div className="mt-5"><Save busy={busy} msg={msg} onClick={save} /></div>
    </details>
  );
}

function PresetForm({ preset, boxes, data, token, reload }: { preset?: GiftPreset; boxes: GiftBox[]; data: LaunchData; token: string; reload: () => Promise<void> }) {
  const [f, setF] = useState({ key: preset?.key ?? "", title: preset?.title ?? "", blurb: preset?.blurb ?? "", boxId: preset?.boxId ?? boxes[0]?.id ?? "", audience: preset?.audience ?? "men", status: preset?.status ?? "coming_soon", sort: String(preset?.sort ?? 100) });
  const [items, setItems] = useState<PresetItem[]>(preset?.items ?? []);
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const upd = (i: number, p: Partial<PresetItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  async function save() {
    setBusy(true);
    const r = await put(token, "preset", { ...f, sort: Number(f.sort), items: items.map((x) => ({ category: x.category, productHandle: x.productHandle || undefined, options: x.options, quantity: x.quantity ?? 1 })) });
    setBusy(false); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) await reload();
  }
  return (
    <details className="py-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-row font-medium text-white">{preset ? preset.title : "Add a curated box"}<span className="text-meta font-normal text-silver">{preset ? `${preset.status === "live" ? "Live" : "Coming soon"} · ${preset.audience}` : ""}</span></summary>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Key"><input value={f.key} onChange={(e) => setF({ ...f, key: e.target.value })} disabled={Boolean(preset)} className={field} /></Field>
        <Field label="Name"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={field} /></Field>
        <Field label="Box"><select value={f.boxId} onChange={(e) => setF({ ...f, boxId: e.target.value })} className={field}>{boxes.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></Field>
        <Field label="For"><select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value as "men" })} className={field}><option value="men">Men</option><option value="women">Women</option><option value="couples">Couples</option></select></Field>
        <Field label="Status"><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as "live" })} className={field}><option value="live">Live</option><option value="coming_soon">Coming soon</option></select></Field>
        <Field label="Order on page"><input inputMode="numeric" value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} className={field} /></Field>
        <div className="sm:col-span-2"><Field label="Description"><input value={f.blurb} onChange={(e) => setF({ ...f, blurb: e.target.value })} className={field} /></Field></div>
      </div>
      <h3 className="mt-6 text-meta font-medium text-white">Contents</h3>
      <div className="mt-3 space-y-3">
        {items.map((it, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-[1fr_1.4fr_1fr_1fr_5rem_auto] sm:items-end">
            <Field label="Category"><select value={it.category} onChange={(e) => upd(i, { category: e.target.value as PresetItem["category"], productHandle: undefined })} className={field}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Product (optional)"><select value={it.productHandle ?? ""} onChange={(e) => upd(i, { productHandle: e.target.value || undefined })} className={field}><option value="">Any</option>{data.products.filter((p) => p.type && p.handle).map((p) => <option key={p.handle} value={p.handle}>{p.title}</option>)}</select></Field>
            <Field label="Colour"><input value={it.options?.Colour ?? ""} onChange={(e) => upd(i, { options: { ...it.options, ...(e.target.value ? { Colour: e.target.value } : {}) } })} className={field} /></Field>
            <Field label="Size"><input value={it.options?.Size ?? ""} onChange={(e) => upd(i, { options: { ...it.options, ...(e.target.value ? { Size: e.target.value } : {}) } })} className={field} /></Field>
            <Field label="Qty"><input inputMode="numeric" value={it.quantity ?? 1} onChange={(e) => upd(i, { quantity: Number(e.target.value) || 1 })} className={field} /></Field>
            <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} className="min-h-11 px-2 text-meta text-silver hover:text-white">Remove</button>
          </div>
        ))}
        <button type="button" onClick={() => setItems([...items, { category: "quran", quantity: 1 }])} className={btn("outline", "sm")}>Add a piece</button>
      </div>
      <div className="mt-6"><Save busy={busy} msg={msg} onClick={save} /></div>
    </details>
  );
}
