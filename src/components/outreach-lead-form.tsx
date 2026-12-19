"use client";

import { useEffect, useState } from "react";
import { btn } from "@/components/ui/button";

type Props = { token: string; kinds: { value: "interest" | "quote_request" | "gift_claim" | "callback"; label: string }[]; qtyOptions: number[]; giftTitle: string | null; giftMax: number };
const field = "h-12 w-full min-w-0 rounded border border-line-strong bg-transparent px-3 text-[16px] text-white focus:border-white";
function ping(token: string, event: "view" | "cta_open" | "form_start") {
  try { const k = `yq-ev-${event}-${token.slice(0, 8)}`; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch { /* private mode: send anyway */ }
  fetch("/api/outreach/engage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, event }), keepalive: true }).catch(() => {});
}
/** Runs only in a real browser after load, so scanners and previews never count. */
export function LinkBeacon({ token }: { token: string }) {
  useEffect(() => { const t = window.setTimeout(() => ping(token, "view"), 1200); return () => window.clearTimeout(t); }, [token]);
  return null;
}
export function OutreachLeadForm({ token, kinds, qtyOptions, giftTitle, giftMax }: Props) {
  const [kind, setKind] = useState(kinds[0].value);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); const g = (k: string) => String(f.get(k) ?? "");
    setBusy(true); setMsg("");
    const body: Record<string, unknown> = { token, kind, name: g("name"), email: g("email"), message: g("message"), quantity: g("quantity") || (kind === "gift_claim" ? 1 : undefined), neededBy: g("neededBy") || undefined };
    if (kind === "gift_claim") body.address = { name: g("a_name"), line1: g("a_line1"), line2: g("a_line2"), city: g("a_city"), postcode: g("a_postcode"), country: "GB", phone: g("a_phone") };
    const r = await fetch("/api/outreach/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as { error?: string }; setBusy(false);
    if (r.ok) setDone(true); else setMsg(d.error ?? "Something went wrong. Please try again.");
  }
  if (done) return <div role="status" className="max-w-xl"><h2 className="t-title">Thank you.</h2><p className="t-lead mt-3">We have your details and will reply by email. Nothing has been ordered or charged.</p></div>;
  return (
    <form id="respond" onSubmit={submit} onFocus={() => ping(token, "form_start")} className="grid max-w-xl gap-5 scroll-mt-24">
      {kinds.length > 1 && <fieldset><legend className="t-label mb-3">What would you like to do?</legend><div className="grid gap-2">{kinds.map((k) => <label key={k.value} className="flex min-h-12 items-center gap-3 text-meta text-silver"><input type="radio" name="kind" checked={kind === k.value} onChange={() => setKind(k.value)} />{k.label}</label>)}</div></fieldset>}
      <label className="grid gap-1.5 text-meta text-silver">Your name<input name="name" required minLength={2} autoComplete="name" className={field} /></label>
      <label className="grid gap-1.5 text-meta text-silver">Email<input name="email" type="email" required autoComplete="email" className={field} /></label>
      {(kind === "quote_request" || kind === "interest") && (
        <>
          <label className="grid gap-1.5 text-meta text-silver">Roughly how many do you need?{qtyOptions.length > 0 ? <select name="quantity" className={field} required={kind === "quote_request"}><option value="">Choose</option>{qtyOptions.map((q) => <option key={q} value={q}>{q}</option>)}</select> : <input name="quantity" inputMode="numeric" className={field} required={kind === "quote_request"} />}</label>
          <label className="grid gap-1.5 text-meta text-silver">When do you need them by? (optional)<input name="neededBy" type="date" className={field} /></label>
        </>
      )}
      {kind === "gift_claim" && giftTitle && (
        <fieldset className="grid gap-3"><legend className="t-label mb-2">Where should we send {giftTitle}? {giftMax > 1 ? `(up to ${giftMax})` : ""}</legend>
          {giftMax > 1 && <label className="grid gap-1.5 text-meta text-silver">How many<input name="quantity" type="number" min={1} max={giftMax} defaultValue={1} className={field} /></label>}
          <label className="grid gap-1.5 text-meta text-silver">Name on the parcel<input name="a_name" required autoComplete="shipping name" className={field} /></label>
          <label className="grid gap-1.5 text-meta text-silver">Address<input name="a_line1" required autoComplete="shipping address-line1" className={field} /></label>
          <label className="grid gap-1.5 text-meta text-silver">Address line 2 (optional)<input name="a_line2" autoComplete="shipping address-line2" className={field} /></label>
          <div className="grid grid-cols-2 gap-3"><label className="grid gap-1.5 text-meta text-silver">Town or city<input name="a_city" required className={field} /></label><label className="grid gap-1.5 text-meta text-silver">Postcode<input name="a_postcode" required autoComplete="shipping postal-code" className={field} /></label></div>
          <label className="grid gap-1.5 text-meta text-silver">Phone for the courier (optional)<input name="a_phone" type="tel" className={field} /></label>
          <p className="text-fine text-ash">Your address is used only to send this item. Please say it was a gift if you share it.</p>
        </fieldset>
      )}
      <label className="grid gap-1.5 text-meta text-silver">Anything we should know? (optional)<textarea name="message" rows={3} maxLength={1000} className="min-h-24 w-full rounded border border-line-strong bg-transparent px-3 py-2 text-[16px] text-white focus:border-white" /></label>
      <p role="status" className="min-h-6 text-meta text-gold">{msg}</p>
      <button type="submit" disabled={busy} className={btn("primary", "lg")}>{busy ? "Sending…" : kind === "gift_claim" ? "Request this gift" : kind === "callback" ? "Ask us to call" : "Send"}</button>
      <p className="text-fine text-ash">This does not place an order. We will reply by email to confirm anything.</p>
    </form>
  );
}
