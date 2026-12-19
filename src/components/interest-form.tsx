"use client";

import { BusyLabel } from "./ui/spinner";
import { useState } from "react";
import { RAMADAN_INTERESTS } from "@/lib/interest";
import { btn } from "./ui/button";
import { IconCheck } from "./ui/icons";

const OPTIONS = RAMADAN_INTERESTS;

export function InterestForm({ consentText }: { consentText: string }) {
  const [st, setSt] = useState<{ s: "idle" | "loading" | "done" | "error"; msg: string }>({ s: "idle", msg: "" });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSt({ s: "loading", msg: "" });
    try {
      const res = await fetch("/api/interest", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: f.get("email"), interests: f.getAll("interests"), consent: f.get("consent") === "on", website: f.get("website") }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      setSt(res.ok ? { s: "done", msg: "" } : { s: "error", msg: d.error ?? "Something went wrong. Please try again." });
    } catch { setSt({ s: "error", msg: "Connection problem. Please try again." }); }
  }
  if (st.s === "done")
    return <p role="status" className="animate-swap flex items-start gap-3 text-row text-white"><IconCheck size={20} className="mt-1 shrink-0 text-gold" /> Thank you. We&apos;ve noted what you&apos;re interested in.</p>;
  return (
    <form onSubmit={submit} className="grid gap-6">
      <fieldset>
        <legend className="mb-3 text-meta text-silver">I&apos;m interested in</legend>
        <div className="flex flex-wrap gap-2">
          {OPTIONS.map((o) => (
            <label key={o} className="cursor-pointer">
              <input type="checkbox" name="interests" value={o} className="peer sr-only" />
              <span className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-meta text-silver transition-colors peer-checked:border-white peer-checked:bg-white peer-checked:text-black peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-gold">{o}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-2 text-meta text-silver">Email address
        <input name="email" type="email" required autoComplete="email" className="h-12 w-full min-w-0 rounded-full border border-line-strong bg-transparent px-5 text-[16px] text-white focus:border-white" />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-meta leading-snug text-silver">
        <input type="checkbox" name="consent" className="mt-0.5 shrink-0" />
        <span>Optional: {consentText}</span>
      </label>
      <div>
        <button type="submit" disabled={st.s === "loading"} className={btn("primary", "lg")}><BusyLabel busy={st.s === "loading"} idle="Register interest" working="Saving…" /></button>
        <p role="alert" className={`mt-3 text-meta ${st.s === "error" ? "text-white" : "sr-only"}`}>{st.msg}</p>
      </div>
    </form>
  );
}
