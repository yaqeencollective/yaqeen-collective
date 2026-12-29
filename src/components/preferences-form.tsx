"use client";
import { useState } from "react";
import { INTERESTS, TOPICS, type TopicKey } from "@/lib/community";

export function PreferencesForm({ token, topics, interests }: { token: string; topics: Record<TopicKey, boolean>; interests: string[] }) {
  const [t, setT] = useState(topics); const [i, setI] = useState<string[]>(interests); const [msg, setMsg] = useState("");
  async function send(body: Record<string, unknown>, ok: string) {
    setMsg("Saving…");
    const r = await fetch("/api/community/preferences", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, ...body }) });
    const d = (await r.json().catch(() => ({}))) as { error?: string };
    setMsg(r.ok ? ok : d.error ?? "Something went wrong.");
  }
  return (
    <div className="mt-10 grid gap-8">
      <fieldset><legend className="text-ui font-medium text-white">I would like to hear about</legend>
        <div className="mt-3 grid gap-1">{TOPICS.map(([k, label]) => <label key={k} className="flex min-h-11 items-center gap-3 text-ui text-silver"><input type="checkbox" checked={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.checked })} />{label}</label>)}</div></fieldset>
      <fieldset><legend className="text-ui font-medium text-white">Products I am interested in</legend>
        <div className="mt-3 grid gap-1">{INTERESTS.map(([k, label]) => <label key={k} className="flex min-h-11 items-center gap-3 text-ui text-silver"><input type="checkbox" checked={i.includes(k)} onChange={(e) => setI(e.target.checked ? [...i, k] : i.filter((x) => x !== k))} />{label}</label>)}</div></fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => send({ topics: t, interests: i }, "Saved.")} className="press inline-flex min-h-12 items-center rounded-full bg-white px-8 text-ui font-medium text-black">Save preferences</button>
        <button type="button" onClick={() => window.confirm("Stop all Yaqeen marketing emails?") && send({ action: "unsubscribe" }, "You have been unsubscribed. We are sorry to see you go.")} className="min-h-12 text-ui text-silver underline underline-offset-4">Unsubscribe from everything</button>
      </div>
      <p role="status" aria-live="polite" className="min-h-6 text-meta text-white">{msg}</p>
    </div>
  );
}
