"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, field } from "./ui";
import { SHIPPABLE_COUNTRIES, type ShippingConfig } from "@/lib/shipping-config";

type S = { shipping: ShippingConfig; announcement: { enabled: boolean; text: string; href?: string | null } };

export function SettingsScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<S>(token, "/api/admin/settings");
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && <div className="grid grid-cols-[minmax(0,1fr)] gap-16"><Shipping s={data.shipping} token={token} /><Announcement a={data.announcement} token={token} /></div>}
    </Async>
  );
}

async function put(token: string, key: string, value: unknown) { return adminFetch(token, "/api/admin/settings", { method: "PUT", body: { key, value } }); }

function Shipping({ s, token }: { s: ShippingConfig; token: string }) {
  const [f, setF] = useState({ free: String(s.freeThresholdGBP), uk: String(s.ukStandardPriceGBP), intl: s.internationalPriceGBP === null ? "" : String(s.internationalPriceGBP), dmin: s.deliveryDays ? String(s.deliveryDays.min) : "", dmax: s.deliveryDays ? String(s.deliveryDays.max) : "", countries: s.countries, approved: s.approved });
  const [msg, setMsg] = useState("");
  const intlOn = f.countries.some((c) => c !== "GB");
  return (
    <form className="grid max-w-2xl gap-6" onSubmit={async (e) => {
      e.preventDefault(); setMsg("Saving…");
      const r = await put(token, "config.shipping", { freeThresholdGBP: Number(f.free), ukStandardPriceGBP: Number(f.uk), internationalPriceGBP: f.intl === "" ? null : Number(f.intl), deliveryDays: f.dmin !== "" && f.dmax !== "" ? { min: Number(f.dmin), max: Number(f.dmax) } : null, countries: f.countries, approved: f.approved });
      setMsg(r.ok ? "Saved. The bag, product pages, footer and Stripe checkout use these figures." : r.data.error ?? "Could not save.");
    }}>
      <div><h2 className="t-sub">Delivery</h2><p className="mt-2 text-meta text-silver">One set of figures drives the bag, the product pages, the footer and the Stripe checkout, so a customer is never shown one price and charged another. The free-delivery threshold and the UK charge are provisional until you mark them approved.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Free UK delivery from (£)"><input required inputMode="decimal" value={f.free} onChange={(e) => setF({ ...f, free: e.target.value })} className={field} /></Field>
        <Field label="UK standard delivery (£)"><input required inputMode="decimal" value={f.uk} onChange={(e) => setF({ ...f, uk: e.target.value })} className={field} /></Field>
        <Field label="Delivery time, from (working days)" hint="Optional. Only fill in both once your carrier confirms it."><input inputMode="numeric" value={f.dmin} onChange={(e) => setF({ ...f, dmin: e.target.value.replace(/\D/g, "") })} className={field} /></Field>
        <Field label="Delivery time, to (working days)"><input inputMode="numeric" value={f.dmax} onChange={(e) => setF({ ...f, dmax: e.target.value.replace(/\D/g, "") })} className={field} /></Field>
        <Field label="International delivery (£)" hint="Leave empty to deliver in the UK only."><input inputMode="decimal" value={f.intl} onChange={(e) => setF({ ...f, intl: e.target.value })} className={field} /></Field>
      </div>
      <fieldset><legend className="text-meta text-silver">Countries we deliver to</legend>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">{SHIPPABLE_COUNTRIES.map((c) => <label key={c} className="flex min-h-11 items-center gap-2 text-meta text-white"><input type="checkbox" checked={f.countries.includes(c)} disabled={c === "GB"} onChange={(e) => setF({ ...f, countries: e.target.checked ? [...f.countries, c] : f.countries.filter((x) => x !== c) })} />{c}</label>)}</div>
        {intlOn && f.intl === "" && <p className="mt-2 text-meta text-gold">Set an international price, or untick the other countries.</p>}
      </fieldset>
      <label className="flex min-h-11 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={f.approved} onChange={(e) => setF({ ...f, approved: e.target.checked })} />I have confirmed these figures with my carrier and costs</label>
      <div className="flex items-center gap-4"><button type="submit" className={btn("primary", "sm")}>Save delivery settings</button><p role="status" className="text-meta text-silver">{msg}</p></div>
    </form>
  );
}

function Announcement({ a, token }: { a: S["announcement"]; token: string }) {
  const [f, setF] = useState({ enabled: a.enabled, text: a.text, href: a.href ?? "" });
  const [msg, setMsg] = useState("");
  return (
    <form className="grid max-w-2xl gap-5" onSubmit={async (e) => { e.preventDefault(); setMsg("Saving…"); const r = await put(token, "config.announcement", { enabled: f.enabled, text: f.text, href: f.href || null }); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); }}>
      <div><h2 className="t-sub">Announcement strip</h2><p className="mt-2 text-meta text-silver">Off by default. Only say what is true: no urgency, no discounts you are not running.</p></div>
      <label className="flex min-h-11 items-center gap-2 text-meta text-white"><input type="checkbox" checked={f.enabled} onChange={(e) => setF({ ...f, enabled: e.target.checked })} />Show the announcement</label>
      <Field label="Text"><input maxLength={140} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} className={field} /></Field>
      <Field label="Link (optional)" hint="A page on this site, e.g. /pages/shipping"><input value={f.href} onChange={(e) => setF({ ...f, href: e.target.value })} className={field} /></Field>
      <div className="flex items-center gap-4"><button type="submit" className={btn("primary", "sm")}>Save announcement</button><p role="status" className="text-meta text-silver">{msg}</p></div>
    </form>
  );
}

export function SettingsApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <SettingsScreen token={token} />}</AdminScreen>;
}
