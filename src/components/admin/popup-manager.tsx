"use client";

import { useEffect, useState } from "react";
import { btn } from "../ui/button";
import { Async, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Stat, field } from "./ui";
import { PopupCard } from "../welcome-popup";
import { POPUP_KINDS, parsePopupConfig, type PopupConfig, type PopupKind, type PopupStats } from "@/lib/popup";

type Data = {
  config: PopupConfig; presets: Record<PopupKind, Partial<PopupConfig>>; channelSet: boolean;
  followers: { count: number | null; at: string | null; milestone: number; reached: boolean };
  giveaway: { status: string; prize_confirmed: boolean; entries: { total: number; confirmed: number } | null } | null;
  stats: { all: PopupStats; last7: PopupStats; last30: PopupStats; rates: { dismissRate: number | null; clickRate: number | null; detailsRate: number | null }; giveawayEntries: { total: number; confirmed: number } | null };
  note: string;
};
const pct = (n: number | null) => (n == null ? "–" : `${(n * 100).toFixed(1)}%`);

/** Growth Hub > Pop-up: edit the welcome pop-up (copy, images, prize, milestone, frequency, status) with a live preview, and read its performance. */
export function PopupManager({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/popup");
  const [c, setC] = useState<PopupConfig | null>(null); const [msg, setMsg] = useState(""); const [view, setView] = useState<"milestone" | "giveaway">("milestone");
  useEffect(() => { if (data) setC(data.config); }, [data]);
  const set = <K extends keyof PopupConfig>(k: K, v: PopupConfig[K]) => setC((x) => (x ? { ...x, [k]: v } : x));
  const save = async (next?: PopupConfig) => {
    const body = next ?? c; if (!body) return; setMsg("Saving…"); const r = await adminFetch<{ ok?: boolean }>(token, "/api/admin/popup", { method: "PUT", body: { config: body } });
    setMsg(r.ok ? "Saved. Changes reach the site within a minute." : r.data.error ?? "Could not save."); if (r.ok) reload();
  };
  const preset = (k: PopupKind) => { if (c && data) setC(parsePopupConfig({ ...c, ...data.presets[k], kind: k })); };
  return (
    <section aria-label="Welcome pop-up"><h2 className="t-sub">Welcome pop-up</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">One pop-up for every campaign: the first giveaway, Ramadan, exclusive offers and collection launches. It never shows on checkout or the bag, and not again for a week after someone closes it. It does not ask for an email: the main button goes straight to your WhatsApp Channel.</p>
      <p role="status" className="mt-3 min-h-6 text-meta text-white">{msg}</p>
      <Async loading={loading} error={error} retry={reload}>
        {data && c && (
          <div className="grid gap-12">
            <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
              <Stat label="Status" value={c.status === "live" ? "Live" : c.status === "paused" ? "Paused" : "Draft"} sub={c.status === "live" ? "Visitors can see it" : "Not shown to visitors"} />
              <Stat label="WhatsApp followers (you type this in)" value={data.followers.count ?? "Not recorded"} sub={data.followers.at ? `As at ${data.followers.at}. Milestone ${data.followers.milestone}.` : `Milestone ${data.followers.milestone}. Record it in Community.`} />
              <Stat label="Channel link" value={data.channelSet ? "Set" : "Missing"} tone={data.channelSet ? undefined : "warn"} />
              <Stat label="Giveaway prizes" value={data.giveaway ? (data.giveaway.prize_confirmed ? "Confirmed" : "Not confirmed") : "No giveaway yet"} tone={data.giveaway?.prize_confirmed ? undefined : "warn"} sub={data.giveaway ? `Draw is ${data.giveaway.status}` : undefined} />
            </div>
            {data.followers.reached && c.phase === "milestone" && c.kind === "giveaway" && <p className="border border-line p-4 text-meta text-white">The Channel has reached {data.followers.milestone} followers. When the giveaway is approved you can switch the pop-up to promote it: set Phase to &quot;Giveaway is open&quot; below.</p>}

            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Start from a campaign">{POPUP_KINDS.map(([k, l]) => <button key={k} type="button" onClick={() => preset(k)} className={`press min-h-11 rounded-full border px-4 text-meta ${c.kind === k ? "border-white text-white" : "border-line text-silver"}`}>{l}</button>)}</div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Status"><select className={field} value={c.status} onChange={(e) => set("status", e.target.value as PopupConfig["status"])}><option value="draft">Draft (hidden)</option><option value="live">Live</option><option value="paused">Paused</option></select></Field>
                  <Field label="Phase" hint="Switch once the giveaway is approved"><select className={field} value={c.phase} onChange={(e) => { set("phase", e.target.value as PopupConfig["phase"]); setView(e.target.value as "milestone" | "giveaway"); }}><option value="milestone">Asking for followers</option><option value="giveaway">Giveaway is open</option></select></Field>
                </div>
                <Field label="Campaign name (used in tracking)"><input className={field} value={c.campaign} onChange={(e) => set("campaign", e.target.value)} /></Field>
                <Field label="Headline (two short lines: press Enter between them)"><textarea className={`${field} h-24 py-2`} value={c.headline} maxLength={70} onChange={(e) => set("headline", e.target.value)} /></Field>
                <Field label="Unlock line" hint="{milestone} becomes the follower target"><input className={field} value={c.unlockLine} maxLength={60} onChange={(e) => set("unlockLine", e.target.value)} /></Field>
                <Field label="Supporting line"><input className={field} value={c.supportLine} maxLength={100} onChange={(e) => set("supportLine", e.target.value)} /></Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Main button"><input className={field} value={c.ctaLabel} maxLength={40} onChange={(e) => set("ctaLabel", e.target.value)} /></Field>
                  <Field label="Details link"><input className={field} value={c.detailsLabel} maxLength={30} onChange={(e) => set("detailsLabel", e.target.value)} /></Field>
                  <Field label="Details page"><input className={field} value={c.detailsHref} onChange={(e) => set("detailsHref", e.target.value)} /></Field>
                  <Field label="Dismiss text"><input className={field} value={c.laterLabel} maxLength={24} onChange={(e) => set("laterLabel", e.target.value)} /></Field>
                  <Field label="Giveaway-phase headline"><textarea className={`${field} h-24 py-2`} value={c.giveawayHeadline} maxLength={70} onChange={(e) => set("giveawayHeadline", e.target.value)} /></Field>
                  <Field label="Giveaway-phase line"><input className={field} value={c.giveawayUnlockLine} maxLength={60} onChange={(e) => set("giveawayUnlockLine", e.target.value)} /></Field>
                  <Field label="Giveaway-phase button"><input className={field} value={c.giveawayCtaLabel} maxLength={40} onChange={(e) => set("giveawayCtaLabel", e.target.value)} /></Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Follower milestone"><input inputMode="numeric" className={field} value={c.milestone} onChange={(e) => set("milestone", Number(e.target.value) || 0)} /></Field>
                  <Field label="Linked giveaway key"><input className={field} value={c.giveawayKey} onChange={(e) => set("giveawayKey", e.target.value)} /></Field>
                </div>
                <h3 className="mt-2 text-ui font-medium text-white">When it appears</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="After (seconds)"><input inputMode="numeric" className={field} value={c.delaySeconds} onChange={(e) => set("delaySeconds", Number(e.target.value) || 0)} /></Field>
                  <Field label="Or after scrolling (% of page)" hint="Whichever comes first"><input inputMode="numeric" className={field} value={c.scrollPercent} onChange={(e) => set("scrollPercent", Number(e.target.value) || 0)} /></Field>
                  <Field label="Not again after closing (days)"><input inputMode="numeric" className={field} value={c.dismissDays} onChange={(e) => set("dismissDays", Number(e.target.value) || 1)} /></Field>
                  <Field label="Not again after tapping join (days)"><input inputMode="numeric" className={field} value={c.clickedDays} onChange={(e) => set("clickedDays", Number(e.target.value) || 1)} /></Field>
                </div>
                <p className="text-fine text-ash">Always hidden on checkout, the bag, admin and the community and giveaway pages. A visitor sees it at most once per visit.</p>
                <div className="flex flex-wrap gap-3"><button type="submit" className={btn("primary", "md")}>Save</button>
                  {c.status !== "live" && <button type="button" className={btn("outline", "md")} onClick={() => { const n = { ...c, status: "live" as const }; setC(n); void save(n); }}>Save and go live</button>}
                  {c.status === "live" && <button type="button" className={btn("outline", "md")} onClick={() => { const n = { ...c, status: "paused" as const }; setC(n); void save(n); }}>Pause</button>}</div>
                {c.status !== "live" && c.kind === "giveaway" && <p className="text-fine text-ash">Going live needs the Channel link saved and the giveaway prizes confirmed (Community &gt; Community Draw &gt; Confirm both prizes), because the pop-up promises them.</p>}
              </form>
              <div className="lg:sticky lg:top-6 lg:self-start">
                <p className="mb-2 text-fine uppercase tracking-[0.2em] text-ash">Preview</p>
                <div className="mx-auto max-w-[24rem] border border-line bg-black p-3"><PopupCard cfg={{ ...c, phase: view }} onClose={() => {}} titleId="yq-popup-preview" /></div>
                <div className="mt-3 flex gap-2"><button type="button" className={btn(view === "milestone" ? "primary" : "outline", "sm")} onClick={() => setView("milestone")}>Follower phase</button><button type="button" className={btn(view === "giveaway" ? "primary" : "outline", "sm")} onClick={() => setView("giveaway")}>Giveaway phase</button></div>
              </div>
            </div>

            <div className="grid gap-5 border-t border-line pt-8">
              <h3 className="text-ui font-medium text-white">Performance (campaign: {c.campaign})</h3>
              <div className="grid grid-cols-2 gap-6 md:grid-cols-5">
                <Stat label="Shown" value={data.stats.all.impressions} sub={`${data.stats.last7.impressions} in 7 days`} />
                <Stat label="Closed" value={data.stats.all.dismissals} sub={`${pct(data.stats.rates.dismissRate)} of shown`} />
                <Stat label="Join-link taps" value={data.stats.all.whatsappLinkClicks} sub={`${pct(data.stats.rates.clickRate)} of shown. Taps, not followers`} />
                <Stat label="Giveaway details taps" value={data.stats.all.detailsClicks} sub={`${pct(data.stats.rates.detailsRate)} of shown`} />
                <Stat label="Giveaway entries" value={data.stats.giveawayEntries ? data.stats.giveawayEntries.total : "–"} sub={data.stats.giveawayEntries ? `${data.stats.giveawayEntries.confirmed} confirmed. Counted separately` : "No giveaway linked"} />
              </div>
              <p className="max-w-2xl text-fine text-ash">{data.note} Giveaway entries are people who sent an entry and are never added to the email list unless they choose to join it.</p>
            </div>
          </div>
        )}
      </Async>
    </section>
  );
}
