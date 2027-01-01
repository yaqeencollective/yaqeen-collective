"use client";

import { useEffect, useId, useState } from "react";
import { COMMUNITY_CONSENT, INTERESTS } from "@/lib/community";

type Status = "idle" | "loading" | "done" | "error";
const SOURCES = ["community", "qr", "social", "giveaway", "whatsapp", "order", "product", "home", "footer", "winter"];

/**
 * The sign-up is one line: an email, an arrow. Name and interests sit behind a quiet link; consent is its own unticked box (required to submit).
 * Source, campaign and referral are read from the link the visitor arrived by.
 */
export function CommunityJoin({ whatsappChannel, source = "community" }: { whatsappChannel: boolean; source?: string }) {
  const id = useId(); const [status, setStatus] = useState<Status>("idle"); const [message, setMessage] = useState(""); const [more, setMore] = useState(false);
  const [attr, setAttr] = useState<{ source: string; campaign?: string; ref?: string; utm: Record<string, string> }>({ source, utm: {} });
  useEffect(() => {
    const q = new URLSearchParams(window.location.search); const src = q.get("source") ?? q.get("utm_source") ?? ""; const utm: Record<string, string> = {};
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content"]) { const v = q.get(k); if (v) utm[k] = v; }
    setAttr({ source: SOURCES.includes(src) ? src : source, campaign: q.get("campaign") ?? q.get("utm_campaign") ?? undefined, ref: q.get("ref") ?? undefined, utm });
  }, [source]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setStatus("loading");
    try {
      const res = await fetch("/api/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.get("email"), firstName: f.get("firstName"), interests: f.getAll("interest"), consent: f.get("consent") === "on", consentVersion: COMMUNITY_CONSENT.version, website: f.get("website"), source: attr.source, campaign: attr.campaign, ref: attr.ref, utm: attr.utm }) });
      const d = (await res.json().catch(() => ({}))) as { error?: string; already?: boolean };
      if (!res.ok) { setStatus("error"); setMessage(d.error ?? "Something went wrong. Please try again."); return; }
      setStatus("done"); setMessage(d.already ? "You are already part of the community." : "Open the email we have just sent and tap Confirm. Then you are in.");
    } catch { setStatus("error"); setMessage("Connection problem. Please try again."); }
  }
  const wa = `/go/whatsapp/channel?source=${attr.source}${attr.campaign ? `&campaign=${encodeURIComponent(attr.campaign)}` : ""}`;
  if (status === "done") return (
    <div role="status" className="animate-swap">
      <p className="text-[clamp(1.9rem,6vw,2.6rem)] font-medium leading-[1.05] tracking-[-0.04em] text-white">Check your inbox.</p>
      <p className="mt-4 max-w-sm text-[1.05rem] leading-relaxed text-[#a1a1a1]">{message}</p>
      {whatsappChannel && <a href={wa} className="press mt-7 inline-block border-b border-white/40 pb-1 text-[1.02rem] text-white hover:border-white">Follow the Channel on WhatsApp</a>}
    </div>
  );
  return (
    <form onSubmit={submit} aria-label="Join the Yaqeen community">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="flex items-center border-b border-white/30 transition-colors focus-within:border-white">
        <label className="sr-only" htmlFor={`${id}-e`}>Email address</label>
        <input id={`${id}-e`} name="email" type="email" required autoComplete="email" inputMode="email" placeholder="Your email" className="min-w-0 grow bg-transparent py-5 text-[1.45rem] tracking-[-0.02em] text-white placeholder:text-[#6a6a6a] focus:outline-none" />
        <button type="submit" disabled={status === "loading"} aria-label="Join the community" className="press grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-black transition-opacity disabled:opacity-50">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </div>
      <label className="mt-6 flex cursor-pointer items-start gap-3.5 text-[0.9rem] leading-snug text-[#a1a1a1]">
        <input type="checkbox" name="consent" required className="peer sr-only" />
        <span aria-hidden className="mt-[3px] grid h-[1.15rem] w-[1.15rem] shrink-0 place-items-center border border-white/40 text-transparent transition-colors peer-checked:border-white peer-checked:bg-white peer-checked:text-black peer-focus-visible:ring-2 peer-focus-visible:ring-white/50"><svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2"><path d="m2 6.5 2.5 2.5L10 3.5" /></svg></span>
        <span>{COMMUNITY_CONSENT.text}</span>
      </label>
      <div className="mt-6"><div><label className="sr-only" htmlFor={`${id}-n`}>First name</label><input id={`${id}-n`} name="firstName" autoComplete="given-name" placeholder="First name (optional, so we can greet you properly)" className="w-full border-b border-white/20 bg-transparent py-3 text-[1.05rem] text-white placeholder:text-[#6a6a6a] focus:border-white focus:outline-none" /></div></div>
      {!more ? <button type="button" onClick={() => setMore(true)} className="mt-5 text-[0.9rem] text-[#7a7a7a] underline decoration-white/20 underline-offset-4 hover:text-white">Add your interests</button> : (
        <div className="mt-6 grid gap-5">
          <fieldset><legend className="text-[0.85rem] text-[#7a7a7a]">Interested in</legend>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">{INTERESTS.map(([k, label]) => <label key={k} className="cursor-pointer"><input type="checkbox" name="interest" value={k} className="peer sr-only" /><span className="inline-block py-1 text-[0.98rem] text-[#7a7a7a] underline-offset-[6px] transition-colors peer-checked:text-white peer-checked:underline peer-focus-visible:underline">{label}</span></label>)}</div></fieldset>
        </div>
      )}
      <p role="alert" aria-live="polite" className="mt-4 min-h-5 text-[0.9rem] text-[#e7b4a8]">{status === "error" ? message : ""}</p>
    </form>
  );
}
