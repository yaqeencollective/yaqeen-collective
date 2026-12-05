"use client";

import { BusyLabel } from "./ui/spinner";
import { useState } from "react";
import { AUDIENCES, PRODUCT_INTERESTS, QUANTITIES } from "@/lib/enquiry";
import { btn } from "./ui/button";
import { IconCheck } from "./ui/icons";

const field = "h-12 w-full min-w-0 rounded-full border border-line-strong bg-transparent px-5 text-[16px] text-white placeholder:text-ash transition-colors hover:border-white/50 focus:border-white";
const select = `${field} appearance-none bg-black`;

/** Wholesale / bulk-order enquiry. No prices are shown or promised; marketing consent is a separate, unticked box. */
export function EnquiryForm() {
  const [state, setState] = useState<{ s: "idle" | "loading" | "done" | "error"; msg: string }>({ s: "idle", msg: "" });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ s: "loading", msg: "" });
    try {
      const res = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: f.get("name"), organisation: f.get("organisation"), email: f.get("email"), audience: f.get("audience"),
          products: f.getAll("products"), quantity: f.get("quantity"), neededBy: f.get("neededBy"), notes: f.get("notes"),
          marketingOptIn: f.get("marketing") === "on", website: f.get("website"),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setState(res.ok ? { s: "done", msg: "" } : { s: "error", msg: data.error ?? "Something went wrong. Please try again." });
    } catch {
      setState({ s: "error", msg: "Connection problem. Please try again." });
    }
  }

  if (state.s === "done")
    return (
      <p role="status" className="animate-swap flex items-start gap-3 text-row text-white">
        <IconCheck size={20} className="mt-1 shrink-0 text-gold" /> Thank you. We&apos;ve received your enquiry and will reply by email.
      </p>
    );

  return (
    <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
      <label className="grid gap-2 text-meta text-silver">Your name<input name="name" required autoComplete="name" className={field} /></label>
      <label className="grid gap-2 text-meta text-silver">Organisation<input name="organisation" required autoComplete="organization" className={field} /></label>
      <label className="grid gap-2 text-meta text-silver">Business email<input name="email" type="email" required autoComplete="email" className={field} /></label>
      <label className="grid gap-2 text-meta text-silver">You are a…
        <select name="audience" className={select} defaultValue="">
          <option value="" disabled>Select</option>
          {AUDIENCES.map((a) => <option key={a}>{a}</option>)}
        </select>
      </label>
      <fieldset className="md:col-span-2">
        <legend className="mb-3 text-meta text-silver">Products of interest</legend>
        <div className="flex flex-wrap gap-2">
          {PRODUCT_INTERESTS.map((p) => (
            <label key={p} className="cursor-pointer">
              <input type="checkbox" name="products" value={p} className="peer sr-only" />
              <span className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-meta text-silver transition-colors peer-checked:border-white peer-checked:bg-white peer-checked:text-black peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-gold">{p}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-2 text-meta text-silver">Approximate quantity
        <select name="quantity" required className={select} defaultValue="">
          <option value="" disabled>Select</option>
          {QUANTITIES.map((q) => <option key={q}>{q}</option>)}
        </select>
      </label>
      <label className="grid gap-2 text-meta text-silver">Needed by (optional)<input name="neededBy" type="date" className={field} /></label>
      <label className="grid gap-2 text-meta text-silver md:col-span-2">Requirements (colours, sizes, packaging, branding…)
        <textarea name="notes" rows={4} maxLength={2000} className="w-full min-w-0 rounded-[22px] border border-line-strong bg-transparent px-5 py-3 text-[16px] text-white transition-colors hover:border-white/50 focus:border-white" />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-meta leading-snug text-silver md:col-span-2">
        <input type="checkbox" name="marketing" className="mt-0.5 shrink-0" />
        <span>Optional: I&apos;d also like to receive Yaqeen Collective marketing emails. Your enquiry is handled either way.</span>
      </label>
      <div className="md:col-span-2">
        <button type="submit" disabled={state.s === "loading"} className={btn("primary", "lg")}><BusyLabel busy={state.s === "loading"} idle="Discuss a bulk order" working="Sending…" /></button>
        <p role="alert" className={`mt-3 text-meta ${state.s === "error" ? "text-white" : "sr-only"}`}>{state.msg}</p>
      </div>
    </form>
  );
}
