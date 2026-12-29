"use client";
import { useState } from "react";
import { COMMUNITY_CONSENT } from "@/lib/community";

export function GiveawayForm({ gkey, keyword }: { gkey: string; keyword: string | null }) {
  const [state, setState] = useState<{ s: "idle" | "busy" | "done" | "error"; msg: string; ref?: string }>({ s: "idle", msg: "" });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setState({ s: "busy", msg: "" });
    const marketing = f.get("marketing") === "on";
    const r = await fetch(`/api/giveaway/${gkey}/enter`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.get("email"), firstName: f.get("firstName"), igHandle: f.get("igHandle"), eligible: f.get("eligible") === "on", marketing, website: f.get("website") }) });
    const d = (await r.json().catch(() => ({}))) as { error?: string; reference?: string; duplicate?: boolean };
    if (!r.ok) { setState({ s: "error", msg: d.error ?? "Something went wrong." }); return; }
    // The optional email tick is a separate, explicit request to join the community (double opt-in); entering never depends on it.
    if (marketing) await fetch("/api/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.get("email"), firstName: f.get("firstName"), consent: true, consentVersion: COMMUNITY_CONSENT.version, source: "giveaway", campaign: gkey }) }).catch(() => undefined);
    setState({ s: "done", msg: d.duplicate ? "You have already entered this giveaway. Good luck!" : "You are entered. Good luck!", ref: d.reference });
  }
  if (state.s === "done") return (
    <div role="status" className="grid gap-3 text-ui text-white"><p>{state.msg}</p>
      {state.ref && <p className="text-silver">Your entry reference: <span className="tabular select-all rounded-full border border-line-strong px-4 py-1.5 text-white">{state.ref}</span><span className="mt-2 block text-meta text-ash">Keep it. If we ever need to check an Instagram entry, send us this reference by direct message instead of a screenshot.</span></p>}
    </div>
  );
  return (
    <form onSubmit={submit} className="grid gap-4" aria-label="Enter the giveaway">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <label className="grid gap-1 text-meta text-silver">Email address<input name="email" type="email" required autoComplete="email" className="min-h-12 rounded-none border border-line-strong bg-transparent px-4 text-ui text-white" /></label>
      <label className="grid gap-1 text-meta text-silver">First name (optional)<input name="firstName" autoComplete="given-name" className="min-h-12 rounded-none border border-line-strong bg-transparent px-4 text-ui text-white" /></label>
      {keyword && <label className="grid gap-1 text-meta text-silver">Instagram username (optional, only if you also entered by direct message)<input name="igHandle" className="min-h-12 rounded-none border border-line-strong bg-transparent px-4 text-ui text-white" /></label>}
      <label className="flex items-start gap-3 text-meta text-silver"><input type="checkbox" name="eligible" required className="mt-1" /><span>I meet the eligibility conditions and have read the terms below.</span></label>
      <label className="flex items-start gap-3 text-meta text-silver"><input type="checkbox" name="marketing" className="mt-1" /><span>Optional: {COMMUNITY_CONSENT.text} Not ticking this does not affect your entry.</span></label>
      <button type="submit" disabled={state.s === "busy"} className="press inline-flex min-h-12 w-fit items-center rounded-full bg-white px-8 text-ui font-medium text-black disabled:opacity-60">{state.s === "busy" ? "Entering…" : "Enter for free"}</button>
      <p role="alert" aria-live="polite" className="min-h-5 text-meta text-white">{state.s === "error" ? state.msg : ""}</p>
    </form>
  );
}
