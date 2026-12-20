"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { adminFetch } from "./api";
import { Field, field } from "./ui";
import { SERVICES, SERVICE_LABEL, ratesToText, textToRates, type CountryRule, type IntlConfig, type Service } from "@/lib/intl-shipping";

/** International delivery: rates, zones, countries, weights and allowances. Everything starts OFF; each destination needs a zone, a check date and a customer-facing duties note. */
export function IntlShippingForm({ initial, token }: { initial: IntlConfig; token: string }) {
  const [cfg, setCfg] = useState<IntlConfig>(initial);
  const [text, setText] = useState<Record<Service, string>>({ standard: ratesToText(initial.rates.standard), tracked: ratesToText(initial.rates.tracked) });
  const [msg, setMsg] = useState("");
  const [add, setAdd] = useState({ code: "", name: "" });
  const setCountry = (code: string, patch: Partial<CountryRule>) => setCfg({ ...cfg, countries: { ...cfg.countries, [code]: { ...cfg.countries[code], ...patch } } });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const rates = {} as IntlConfig["rates"];
    for (const s of SERVICES) { const r = textToRates(text[s]); if (!r.ok) { setMsg(`${SERVICE_LABEL[s]}: ${r.error}`); return; } rates[s] = r.value; }
    setMsg("Saving…");
    const r = await adminFetch(token, "/api/admin/settings", { method: "PUT", body: { key: "config.shipping_intl", value: { ...cfg, rates } } });
    setMsg(r.ok ? "Saved. The bag and checkout use these rates straight away." : (r.data as { error?: string }).error ?? "Could not save.");
  }

  return (
    <form onSubmit={save} className="grid max-w-3xl gap-6">
      <div>
        <h2 className="t-sub">International delivery</h2>
        <p className="mt-2 text-meta text-silver">Rates below are loaded from the Royal Mail tables you supplied (reviewed 20 Dec 2026; they exclude customs, duties and processing charges). Customer price = Royal Mail online postage for the weight band and zone + the packaging and handling allowance, rounded up to the next whole pound. Off until you switch it on. A destination is offered only when it is enabled, has a zone and rates, and every item in the bag has a recorded weight. Over 2kg is never priced online.</p>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-meta text-white"><input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} />Offer international delivery</label>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Packaging and handling (£)"><input inputMode="decimal" value={cfg.handlingGBP} onChange={(e) => setCfg({ ...cfg, handlingGBP: Number(e.target.value) })} className={field} /></Field>
        <Field label="Outer packaging weight (g)" hint="Weigh the mailer or box you will really use. Required to switch on."><input inputMode="numeric" value={cfg.packagingWeightG ?? ""} onChange={(e) => setCfg({ ...cfg, packagingWeightG: e.target.value === "" ? null : Number(e.target.value) })} className={field} /></Field>
        <label className="flex min-h-11 items-center gap-2 self-end text-meta text-white"><input type="checkbox" checked={cfg.roundUpToPound} onChange={(e) => setCfg({ ...cfg, roundUpToPound: e.target.checked })} />Round up to the next pound</label>
      </div>
      <p className="text-meta text-silver">Product weights are entered per product in the Product pipeline screen: the item with its own retail packaging, WITHOUT the outer postage mailer or box (that is the figure above, counted once per parcel). Gift boxes are not priced abroad until box weights exist.</p>

      {SERVICES.map((s) => (
        <Field key={s} label={`${SERVICE_LABEL[s]}: online postage rates`} hint="One band per line: Zone name, up to grams, price in pounds. Copy the ONLINE column from the Royal Mail page below. Bands up to 2000g.">
          <textarea rows={6} value={text[s]} onChange={(e) => setText({ ...text, [s]: e.target.value })} className={field + " font-mono"} placeholder={"Europe, 100, 0.00\nEurope, 250, 0.00"} />
        </Field>
      ))}

      <div>
        <h3 className="t-sub">Official sources and review dates</h3>
        <div className="mt-3 grid gap-4">
          {cfg.sources.map((src, i) => (
            <div key={src.url} className="grid gap-2 border-t border-line pt-3 sm:grid-cols-3">
              <a className="break-all text-meta text-white underline" href={src.url} target="_blank" rel="noreferrer">{src.url.replace("https://www.", "")}</a>
              <Field label="Price list dated"><input type="date" value={src.priceListDate ?? ""} onChange={(e) => setCfg({ ...cfg, sources: cfg.sources.map((x, j) => (j === i ? { ...x, priceListDate: e.target.value || null } : x)) })} className={field} /></Field>
              <Field label="You reviewed it on"><input type="date" value={src.reviewedOn ?? ""} onChange={(e) => setCfg({ ...cfg, sources: cfg.sources.map((x, j) => (j === i ? { ...x, reviewedOn: e.target.value || null } : x)) })} className={field} /></Field>
              <p className="text-meta text-ash sm:col-span-3">{src.note}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="t-sub">Destinations</h3>
        <p className="mt-2 text-meta text-silver">Enabled needs: a Royal Mail zone, the date you checked its customs and restriction rules (for example US duties, EU import VAT and the country guide), and the duties note customers will read. Blocked and unverified are never offered. Standard zones and Tracked groups come from the Royal Mail tariff. Destinations marked Ready have a drafted customer note and are waiting for your approval; they are NOT offered until Enabled.</p>
        <div className="mt-4 grid gap-6">
          {Object.entries(cfg.countries).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([code, r]) => (
            <fieldset key={code} className="grid gap-3 border-t border-line pt-4 sm:grid-cols-4">
              <legend className="sr-only">{r.name}</legend>
              <div className="sm:col-span-1"><p className="text-ui text-white">{r.name} <span className="text-ash">{code}</span></p>
                <select aria-label={`${r.name} status`} value={r.status} onChange={(e) => setCountry(code, { status: e.target.value as CountryRule["status"] })} className={field + " mt-2"}><option value="unverified">Unverified (off)</option><option value="ready">Ready for approval (off)</option><option value="enabled">Enabled</option><option value="blocked">Blocked</option></select></div>
              <Field label="Standard zone"><input value={r.zone ?? ""} onChange={(e) => setCountry(code, { zone: e.target.value || null })} className={field} /></Field>
              <Field label="Tracked group"><input value={r.trackedZone ?? ""} onChange={(e) => setCountry(code, { trackedZone: e.target.value || null })} className={field} /></Field>
              <Field label="Rules checked on"><input type="date" value={r.verifiedOn ?? ""} onChange={(e) => setCountry(code, { verifiedOn: e.target.value || null })} className={field} /></Field>
              <div className="flex flex-col gap-1 text-meta text-white"><label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={r.standard} onChange={(e) => setCountry(code, { standard: e.target.checked })} />Standard</label><label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={r.tracked} onChange={(e) => setCountry(code, { tracked: e.target.checked })} />Tracked</label></div>
              <div className="sm:col-span-2"><Field label="Duties and taxes note (customers see this)"><textarea rows={2} value={r.dutiesNote} onChange={(e) => setCountry(code, { dutiesNote: e.target.value })} className={field} /></Field></div>
              <div className="sm:col-span-2"><Field label="Restrictions or why blocked (internal)"><textarea rows={2} value={r.restriction} onChange={(e) => setCountry(code, { restriction: e.target.value })} className={field} /></Field></div>
            </fieldset>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <Field label="Add a destination: code"><input maxLength={2} value={add.code} onChange={(e) => setAdd({ ...add, code: e.target.value.toUpperCase() })} className={field + " w-24"} /></Field>
          <Field label="Name"><input value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} className={field} /></Field>
          <button type="button" className={btn("ghost", "sm")} onClick={() => { if (/^[A-Z]{2}$/.test(add.code) && add.code !== "GB" && add.name && !cfg.countries[add.code]) { setCfg({ ...cfg, countries: { ...cfg.countries, [add.code]: { name: add.name, zone: null, standard: true, tracked: true, status: "unverified", dutiesNote: "", restriction: "Not yet checked.", verifiedOn: null } } }); setAdd({ code: "", name: "" }); } }}>Add</button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4"><button type="button" className={btn("outline", "sm")} onClick={() => { const today = new Date().toISOString().slice(0, 10); const n = Object.values(cfg.countries).filter((r) => r.status === "ready").length; if (!n) { setMsg("No destinations are marked Ready for approval."); return; } setCfg({ ...cfg, countries: Object.fromEntries(Object.entries(cfg.countries).map(([k, r]) => [k, r.status === "ready" ? { ...r, status: "enabled" as const, verifiedOn: today } : r])) }); setMsg(`${n} Ready destinations set to Enabled with today's date. Review, then Save.`); }}>Approve all Ready destinations ({Object.values(cfg.countries).filter((r) => r.status === "ready").length})</button><button type="submit" className={btn("primary", "sm")}>Save international delivery</button><p role="status" className="text-meta text-silver">{msg}</p></div>
    </form>
  );
}
