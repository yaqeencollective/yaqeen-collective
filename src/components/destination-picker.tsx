"use client";

import { useEffect, useState } from "react";
import type { BagItem } from "@/context/bag-context";
import { splitBag } from "@/lib/gifts/bag";
import { formatMoney } from "@/lib/format";
import type { Destination } from "@/lib/use-checkout";

type Option = { service: string; label: string; note?: string; amountPence: number; dutiesNote: string; recommended?: boolean };
export type PickedDelivery = { destination: Destination; amountPence: number; label: string } | null;

/**
 * Where is this bag going? The UK is the default and unchanged. Another destination fetches the EXACT delivery price from the server
 * (weight and rate tables are server-side) so the customer sees it before paying; checkout recomputes the same amount.
 */
export function DestinationPicker({ items, countries, onChange }: { items: BagItem[]; countries: { code: string; name: string }[]; onChange: (p: PickedDelivery) => void }) {
  const [country, setCountry] = useState("GB");
  const [options, setOptions] = useState<Option[]>([]);
  const [service, setService] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [message, setMessage] = useState("");
  const key = JSON.stringify(items.map((i) => [i.variantId, i.quantity]));

  useEffect(() => {
    if (country === "GB") { onChange(null); return; }
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState("loading"); onChange(null);
    fetch("/api/shipping/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...splitBag(items), country }) })
      .then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (!live) return;
        if (!ok || !data.options?.length) { setOptions([]); setState("error"); setMessage(data.error ?? "We cannot price delivery to that destination yet."); return; }
        setOptions(data.options); setService(data.options[0].service); setState("idle");
      })
      .catch(() => { if (live) { setState("error"); setMessage("We couldn't work out delivery. Please try again."); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, key]);

  useEffect(() => {
    const o = options.find((x) => x.service === service);
    if (country !== "GB" && o && state === "idle") onChange({ destination: { country, service }, amountPence: o.amountPence, label: o.label });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service, options, state]);

  if (!countries.length) return null;
  const chosen = options.find((x) => x.service === service);
  return (
    <div className="mt-8">
      <label htmlFor="dest" className="block text-meta text-silver">Deliver to</label>
      <select id="dest" value={country} onChange={(e) => setCountry(e.target.value)} className="mt-2 w-full rounded-none border border-line bg-black px-3 py-3 text-ui text-white">
        <option value="GB">United Kingdom</option>
        {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
      </select>
      {country !== "GB" && state === "loading" && <p className="mt-3 text-meta text-silver" aria-live="polite">Working out delivery…</p>}
      {country !== "GB" && state === "error" && <p role="alert" className="mt-3 text-meta text-silver">{message}</p>}
      {country !== "GB" && state === "idle" && options.length > 0 && (
        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">Delivery service</legend>
          {options.map((o) => (
            <label key={o.service} className="flex cursor-pointer items-baseline justify-between gap-4 border border-line px-3 py-3 text-ui has-[:checked]:border-white">
              <span className="flex items-baseline gap-3"><input type="radio" name="svc" value={o.service} checked={service === o.service} onChange={() => setService(o.service)} /><span>{o.label}{o.recommended && <span className="ml-2 text-meta text-silver">Recommended</span>}</span></span>
              <span className="tabular text-white">{formatMoney({ amount: (o.amountPence / 100).toFixed(2), currencyCode: "GBP" })}</span>
            </label>
          ))}
          {chosen?.dutiesNote && <p className="text-meta leading-snug text-ash">{chosen.dutiesNote}</p>}
        </fieldset>
      )}
    </div>
  );
}
