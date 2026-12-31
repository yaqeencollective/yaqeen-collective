"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { Async, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Stat } from "./ui";
import type { AutomationConfig } from "@/lib/automation";

type Data = { config: AutomationConfig; journeys: { key: string; label: string; steps: number }[]; agents: { key: string; name: string | null; status: string }[]; history: { actor: string; action: string; subject: string; created_at: string }[]; audience: { confirmedMarketing: number; unconfirmed: number; unsubscribed: number; bounced: number }; sends7d: { sent: number; failed: number }; webhookConfigured: boolean; levels: Record<string, string>; journeyModes: Record<string, string | number> };

/** Growth Hub > Automation: approve the operating rules once, see what may run on its own, and stop everything with one tap. */
export function AutomationControls({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/automation"); const [msg, setMsg] = useState("");
  const act = async (body: object, ok: string) => { setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/automation", { method: "POST", body }); setMsg(r.ok ? ok : "Could not save."); reload(); };
  return (
    <section aria-label="Automation controls"><h2 className="t-sub">Automation</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Approve the rules once. Anything inside them can run while you are at work. Money, stock, prices and discounts always wait for you. Nothing is sent until the rules are approved and the Resend webhook is connected.</p>
      <p role="status" className="mt-3 min-h-6 text-meta text-white">{msg}</p>
      <Async loading={loading} error={error} retry={reload}>
        {data && (() => { const c = data.config; return (
          <div className="grid gap-10">
            <div className="flex flex-wrap items-center gap-4">
              <button className={btn("primary")} onClick={() => act({ action: c.paused ? "resume" : "pause" }, c.paused ? "Automations resumed." : "Every commercial automation is paused.")}>{c.paused ? "Resume automations" : "Pause everything now"}</button>
              <span className="text-meta text-white">{c.paused ? "PAUSED: nothing commercial runs." : c.approvedAt ? `Rules approved (version ${c.rulesVersion}).` : "Rules not approved yet: nothing marketing runs."}</span>
            </div>
            <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
              <Stat label="Confirmed subscribers" value={String(data.audience.confirmedMarketing)} />
              <Stat label="Unconfirmed" value={String(data.audience.unconfirmed)} />
              <Stat label="Unsubscribed or bounced" value={String(data.audience.unsubscribed + data.audience.bounced)} />
              <Stat label="Sent in 7 days" value={`${data.sends7d.sent} (${data.sends7d.failed} failed)`} />
            </div>
            {!data.webhookConfigured && <p className="text-meta text-gold">Bounce and complaint tracking is not connected yet. Add RESEND_WEBHOOK_SECRET and the webhook URL (see docs/AUTOMATION.md) before approving automatic sending.</p>}
            <div><h3 className="t-label">Rules to approve</h3>
              <ul className="mt-3 grid gap-2 text-ui text-white"><li>Audience: confirmed, subscribed marketing contacts only.</li><li>At most {c.maxPromoPerWeek} promotional emails per person in 7 days, at least {c.minGapDays} days apart, across every journey.</li><li>At most {c.dailyEmailCap} promotional sends a day.</li><li>Categories: {c.approvedCategories.join(", ")}.</li><li>Only available products; no discounts unless approved separately; suppressed after a purchase.</li></ul>
              <div className="mt-4 flex flex-wrap gap-3"><button className={btn("primary")} onClick={() => act({ action: "approve_rules" }, "Rules approved.")}>{c.approvedAt ? "Re-approve these rules" : "Approve these rules"}</button>{c.approvedAt && <button className={btn("outline")} onClick={() => act({ action: "revoke_rules" }, "Approval withdrawn.")}>Withdraw approval</button>}</div></div>
            <div><h3 className="t-label">Journeys</h3><p className="mt-2 text-meta text-silver">Switch on the ones you want to run inside the rules. Their mode (off, propose, auto) is set in Emails and journeys.</p>
              <ul className="mt-3 grid gap-2">{data.journeys.map((j) => (<li key={j.key} className="flex items-center justify-between gap-4 border-t border-line py-3 text-ui text-white"><span>{j.label} <span className="text-silver">({j.steps} steps, mode {String(data.journeyModes[j.key] ?? "off")})</span></span><button className={btn(c.journeys[j.key] ? "primary" : "outline")} onClick={() => act({ action: "set", patch: { journeys: { [j.key]: !c.journeys[j.key] } } }, "Saved. Approve the rules again to activate.")}>{c.journeys[j.key] ? "On" : "Off"}</button></li>))}</ul></div>
            <div><h3 className="t-label">Agents</h3><ul className="mt-3 grid gap-2">{data.agents.map((a) => (<li key={a.key} className="flex items-center justify-between gap-4 border-t border-line py-3 text-ui text-white"><span>{a.name ?? a.key} <span className="text-silver">({a.status})</span></span><button className={btn(c.agents[a.key] === false ? "outline" : "primary")} onClick={() => act({ action: "set", patch: { agents: { [a.key]: c.agents[a.key] === false } } }, "Saved.")}>{c.agents[a.key] === false ? "Switched off" : "Allowed"}</button></li>))}</ul></div>
            <div><h3 className="t-label">What it has done</h3><ul className="mt-3 grid gap-2 text-meta text-silver">{data.history.length === 0 ? <li>Nothing yet.</li> : data.history.map((h, i) => (<li key={i}>{new Date(h.created_at).toLocaleString("en-GB")} · {h.action.replace("automation.", "")} · {h.actor}</li>))}</ul></div>
          </div>); })()}
      </Async>
    </section>
  );
}
