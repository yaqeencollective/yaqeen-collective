"use client";

import { useState } from "react";
import { BusyLabel } from "./ui/spinner";
import { btn } from "./ui/button";
import { IconCheck } from "./ui/icons";
import { CONTACT_TOPICS } from "@/lib/contact";

const field = "h-12 w-full min-w-0 rounded-full border border-line-strong bg-transparent px-5 text-[16px] text-white placeholder:text-ash transition-colors hover:border-white/50 focus:border-white";
const TOPIC: Record<string, string> = { general: "A general question", order: "An order", product: "A product", press: "Press or partnerships", other: "Something else" };

/** Plain contact form. No marketing tick: a message never subscribes anyone. Success is shown only when the server saved it. */
export function ContactForm() {
  const [st, setSt] = useState<{ s: "idle" | "loading" | "done" | "error"; msg: string }>({ s: "idle", msg: "" });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSt({ s: "loading", msg: "" });
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: f.get("name"), email: f.get("email"), topic: f.get("topic"), orderRef: f.get("orderRef"), message: f.get("message"), website: f.get("website") }) });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setSt(res.ok ? { s: "done", msg: "" } : { s: "error", msg: data.error ?? "Something went wrong. Please try again." });
    } catch { setSt({ s: "error", msg: "Connection problem. Please try again." }); }
  }
  if (st.s === "done") return <p role="status" className="animate-swap flex items-start gap-3 text-row text-white"><IconCheck size={20} className="mt-1 shrink-0 text-gold" /> Thank you. Your message has reached us.</p>;
  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-4 md:grid-cols-2" aria-label="Contact us">
      <label className="grid gap-2 text-meta text-silver">Your name (optional)<input name="name" autoComplete="name" className={field} /></label>
      <label className="grid gap-2 text-meta text-silver">Email<input name="email" type="email" required autoComplete="email" className={field} /></label>
      <label className="grid gap-2 text-meta text-silver">What is it about?<select name="topic" defaultValue="general" className={`${field} appearance-none bg-black`}>{CONTACT_TOPICS.map((t) => <option key={t} value={t}>{TOPIC[t]}</option>)}</select></label>
      <label className="grid gap-2 text-meta text-silver">Order number (if it is about an order)<input name="orderRef" inputMode="text" maxLength={40} className={field} /></label>
      <label className="grid gap-2 text-meta text-silver md:col-span-2">Your message<textarea name="message" required minLength={5} maxLength={4000} rows={5} className="w-full min-w-0 rounded-[22px] border border-line-strong bg-transparent px-5 py-3 text-[16px] text-white transition-colors hover:border-white/50 focus:border-white" /></label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <div className="md:col-span-2">
        <button type="submit" disabled={st.s === "loading"} className={btn("primary", "lg")}><BusyLabel busy={st.s === "loading"} idle="Send message" working="Sending…" /></button>
        <p role="alert" className={`mt-3 text-meta ${st.s === "error" ? "text-white" : "sr-only"}`}>{st.msg}</p>
      </div>
    </form>
  );
}
