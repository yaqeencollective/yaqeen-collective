"use client";

import { useEffect, useId, useState } from "react";
import { COMMUNITY_CONSENT, INTERESTS } from "@/lib/community";

type Status = "idle" | "loading" | "done" | "error";
const SOURCES = ["community", "qr", "social", "giveaway", "whatsapp", "order", "product", "home", "footer", "winter"];

/** Free community sign-up. Marketing consent is its own unticked box; everything else is optional. Source, campaign and referral come from the link the visitor arrived by. */
export function CommunityJoin({ whatsappChannel, source = "community" }: { whatsappChannel: boolean; source?: string }) {
  const id = useId(); const [status, setStatus] = useState<Status>("idle"); const [message, setMessage] = useState(""); const [attr, setAttr] = useState<{ source: string; campaign?: string; ref?: string; utm: Record<string, string> }>({ source, utm: {} });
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
      setStatus("done"); setMessage(d.already ? "You are already part of the community." : "Thank you. Check your inbox and tap the link to confirm your place.");
    } catch { setStatus("error"); setMessage("Connection problem. Please try again."); }
  }
  if (status === "done") return (
    <div role="status" className="animate-swap grid gap-5 text-ui text-white">
      <p>{message}</p>
      {whatsappChannel && <a href={`/go/whatsapp/channel?source=${attr.source}${attr.campaign ? `&campaign=${encodeURIComponent(attr.campaign)}` : ""}`} className="press inline-flex min-h-12 w-fit items-center rounded-full border border-line-strong px-8 text-ui text-white">Follow us on WhatsApp</a>}
    </div>
  );
  return (
    <form onSubmit={submit} className="grid gap-4" aria-label="Join the Yaqeen community">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-meta text-silver" htmlFor={`${id}-n`}>First name (optional)<input id={`${id}-n`} name="firstName" autoComplete="given-name" className="min-h-12 rounded-none border border-line-strong bg-transparent px-4 text-ui text-white" /></label>
        <label className="grid gap-1 text-meta text-silver" htmlFor={`${id}-e`}>Email address<input id={`${id}-e`} name="email" type="email" required autoComplete="email" inputMode="email" className="min-h-12 rounded-none border border-line-strong bg-transparent px-4 text-ui text-white" /></label>
      </div>
      <fieldset><legend className="text-meta text-silver">What interests you? (optional)</legend>
        <div className="mt-2 flex flex-wrap gap-x-5">{INTERESTS.map(([k, label]) => <label key={k} className="flex min-h-11 items-center gap-2 text-meta text-silver"><input type="checkbox" name="interest" value={k} />{label}</label>)}</div></fieldset>
      <label className="flex items-start gap-3 text-meta text-silver"><input type="checkbox" name="consent" className="mt-1" required /><span>{COMMUNITY_CONSENT.text}</span></label>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={status === "loading"} className="press inline-flex min-h-12 items-center rounded-full bg-white px-8 text-ui font-medium text-black disabled:opacity-60">{status === "loading" ? "Joining…" : "Join the community"}</button>
        {whatsappChannel && <a href={`/go/whatsapp/channel?source=${attr.source}${attr.campaign ? `&campaign=${encodeURIComponent(attr.campaign)}` : ""}`} className="press inline-flex min-h-12 items-center rounded-full border border-line-strong px-8 text-ui text-white">Follow us on WhatsApp</a>}
      </div>
      <p role="alert" aria-live="polite" className="min-h-5 text-meta text-white">{status === "error" ? message : ""}</p>
    </form>
  );
}
