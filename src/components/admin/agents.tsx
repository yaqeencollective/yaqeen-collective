"use client";

import { createContext, useContext, useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, dateTime, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Value, type ValueData } from "./agents-value";
import { Field, Stat, Table, Td, field, money, pounds, toPence } from "./ui";
import { AUTONOMY_LABELS } from "@/lib/agents/registry";
import { briefText, describeProposal, packText } from "@/lib/agents/proposal-view";

type Readiness = { state: string; label: string; blockers: string[]; notes: string[] };
type Agent = {
  key: string; name: string; objective: string; dataSources: string[]; tools: string[]; prohibited: string[]; engine: "rules" | "model"; tier: string; maxAutonomy: number; approvalFor: string[]; workflows: string[]; part: number;
  autonomy: number; status: "active" | "paused"; emergencyStopped: boolean;
  caps: { monthlyPence: number; dailyPence: number; perRunPence: number | null; maxRequests: number };
  allowedModels: string[]; spend: { monthPence: number; todayPence: number; calls: number };
  schedule: { when: string; enabled: boolean } | null;
  lastRun: { at: string; status: string; trigger: string; summary: string | null; error: string | null; workflow: string | null } | null;
  readiness: Readiness;
  runnable: boolean; draftsIn: string | null;
};
type Approval = { id: string; agent_key: string; kind: string; title: string; created_at: string; action: Record<string, unknown> | null; payload: Record<string, unknown>; action_hash: string | null; action_type: string | null; reason: string | null; evidence: Record<string, unknown> | null; expected_benefit: string | null; estimated_cost_pence: number | null; inventory_impact: string | null; risks: string | null; deadline: string | null; risk_level: "low" | "normal" | "high" };
type Job = { id: string; agent_key: string; workflow: string; kind: string; status: string; attempts: number; max_attempts: number; run_after: string; last_error: string | null; created_at: string };
type Concept = { id: string; title: string; agent_key: string; action_type: string; action: Record<string, unknown>; decided_at: string | null };
type Brief = { approvalId?: string; brief?: Record<string, unknown>; inputTokens?: number; outputTokens?: number; costPence?: number };
type Data = {
  concepts: Concept[]; briefs: Brief[];
  value: ValueData;
  global: { monthlyCapPence: number; dailyCapPence: number; emergencyPause: boolean; providerCaps: Record<string, number>; spentMonthPence: number; spentTodayPence: number; provider: { name: string; keyPresent: boolean; connected: boolean; lastSuccess: string | null }; cron: { secretSet: boolean; emailConfigured: boolean }; preview: boolean; fxUsdToGbp: number; prices: { model: string; inUsd: number; outUsd: number; tier: string; readOn: string }[] };
  agents: Agent[]; approvals: Approval[]; decided: { id: string; agent_key: string; title: string; status: string; decided_at: string | null; revision_note: string | null }[];
  jobs: { recent: Job[]; counts: { queued: number; running: number; dead: number; cancelled: number }; missed: { agent: string; slot: string; lateByHours: number }[] };
  activity: { id: string; agent_key: string; trigger: string; status: string; summary: string | null; error: string | null; workflow: string | null; est_cost_pence: number; started_at: string }[];
};

const nameOf = (d: Data, key: string) => d.agents.find((a) => a.key === key)?.name ?? key;
const TONE: Record<string, string> = { operational: "text-white", ready_for_testing: "text-white", scheduled: "text-white", completed: "text-white", running: "text-gold", awaiting_approval: "text-gold", failed: "text-gold", needs_connection: "text-ash", not_configured: "text-ash", paused: "text-ash" };
const STATE_HELP: [string, string][] = [["Ready for testing", "Switched on, limits set, nothing blocking. You can run it now."], ["Paused", "Switched off. Nothing runs until you switch it on."], ["Running", "A run is in progress."], ["Awaiting approval", "It has proposals waiting for you. Nothing is sent or changed without your approval."], ["Failed", "The last run failed. Open it to see why."], ["Needs connection", "A connection is missing, for example no AI key. It says which."], ["Not configured", "A spending limit or allowed model is still £0 or empty."]];

export function AgentsApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <Screen token={token} />}</AdminScreen>;
}

const TokenCtx = createContext("");
const useToken = () => useContext(TokenCtx);
function Screen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/agents");
  const [msg, setMsg] = useState("");
  const act = async (body: Record<string, unknown>, ok = "Saved.") => {
    setMsg("");
    const r = await adminFetch<{ message?: string }>(token, "/api/admin/agents", { method: "POST", body });
    setMsg(r.ok ? ok : r.data.error ?? r.data.message ?? "Could not save.");
    if (r.ok || r.status === 409) reload();
    return r;
  };
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (
        <TokenCtx.Provider value={token}><div className="grid grid-cols-[minmax(0,1fr)] gap-14">
          <p role="status" aria-live="polite" className="min-h-5 text-meta text-silver">{msg}</p>
          <Status d={data} act={act} />
          <Approvals d={data} act={act} />
          <ApprovedConcepts d={data} act={act} token={token} reload={reload} />
          <AgentList d={data} act={act} reload={reload} />
          <Spending d={data} act={act} />
          <Queue d={data} />
          <Value v={data.value} />
        </div></TokenCtx.Provider>
      )}
    </Async>
  );
}

type Act = (body: Record<string, unknown>, ok?: string) => Promise<{ ok: boolean }>;

function Status({ d, act }: { d: Data; act: Act }) {
  const g = d.global;
  const waiting = d.approvals.length;
  const provider = g.provider.connected ? `Connected (last success ${dateTime(g.provider.lastSuccess)})` : g.provider.keyPresent ? "Key added, not yet proven" : "Not connected";
  return (
    <section aria-labelledby="ag-status">
      <h2 id="ag-status" className="t-sub">Agents at a glance</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Agents only draft and propose. Nothing is sent, posted, paid or changed until you approve the exact action, and nothing here spends money until you set a limit.</p>
      {g.preview && <p className="mt-4 max-w-2xl border border-line p-3 text-fine text-silver">This is a preview deployment. Scheduled jobs and live customer messages belong to production only.</p>}
      {g.emergencyPause && <p role="alert" className="mt-4 max-w-2xl border border-gold p-3 text-meta text-white">The emergency pause is ON. No agent can spend anything until you switch it off.</p>}
      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Waiting for you" value={String(waiting)} sub={waiting ? "Review below" : "Nothing to approve"} tone={waiting ? "warn" : undefined} />
        <Stat label="AI spend today" value={money(g.spentTodayPence)} sub={`Limit ${money(g.dailyCapPence)} a day`} />
        <Stat label="AI spend this month" value={money(g.spentMonthPence)} sub={`Limit ${money(g.monthlyCapPence)}${g.monthlyCapPence === 0 ? " (nothing can be spent)" : ""}`} />
        <Stat label="AI provider" value={g.provider.name} sub={provider} />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => act({ op: "emergency_pause", on: !g.emergencyPause }, g.emergencyPause ? "Emergency pause is off." : "Emergency pause is on.")} className={btn(g.emergencyPause ? "primary" : "outline", "sm")}>{g.emergencyPause ? "Switch emergency pause off" : "Emergency pause all agents"}</button>
        <p className="text-fine text-ash">Scheduler secret: {g.cron.secretSet ? "set" : "not set (scheduled runs are closed)"} · Owner email: {g.cron.emailConfigured ? "ready" : "not configured"}</p>
      </div>
    </section>
  );
}

function Approvals({ d, act }: { d: Data; act: Act }) {
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const batch = d.approvals.filter((a) => sel[a.id] && a.action_hash && a.risk_level !== "high");
  return (
    <section aria-labelledby="ag-appr">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="ag-appr" className="t-sub">Needs your approval</h2>
        {batch.length > 0 && <button type="button" className={btn("primary", "sm")} onClick={async () => { await act({ op: "batch", items: batch.map((a) => ({ id: a.id, hash: a.action_hash })) }, `Approved ${batch.length}.`); setSel({}); }}>Approve {batch.length} selected</button>}
      </div>
      <p className="mt-2 max-w-2xl text-meta text-silver">Each item shows the exact words or action. Approving means exactly this, nothing else: if it changes after you open it, the approval is refused.</p>
      {d.approvals.length === 0 ? <div className="mt-6"><Empty>Nothing is waiting. When an agent drafts something, it appears here first.</Empty></div> : (
        <ul className="mt-6 grid gap-6">
          {d.approvals.map((a) => <li key={a.id}><ApprovalCard a={a} d={d} act={act} checked={Boolean(sel[a.id])} onCheck={(v) => setSel({ ...sel, [a.id]: v })} /></li>)}
        </ul>
      )}
      {d.decided.length > 0 && (
        <details className="mt-8"><summary className="cursor-pointer text-meta text-silver">Recently decided ({d.decided.length})</summary>
          <ul className="mt-3 grid gap-2 text-meta text-silver">{d.decided.map((x) => <li key={x.id}>{x.status} · {nameOf(d, x.agent_key)} · {x.title}{x.revision_note ? ` · asked for: ${x.revision_note}` : ""} · {dateTime(x.decided_at)}</li>)}</ul>
        </details>
      )}
    </section>
  );
}

function Preview({ type, action }: { type: string | null | undefined; action: Record<string, unknown> }) {
  const v = describeProposal(type, action);
  return (
    <div className="grid gap-4">
      <p className="text-fine text-ash">{v.kind}{v.productHandle ? ` · ${v.productHandle}` : ""}</p>
      <dl className="grid gap-3 text-meta sm:grid-cols-2">{v.fields.map((f) => <div key={f.label} className={f.label === "Caption" || f.label === "The idea" ? "sm:col-span-2" : ""}><dt className="text-fine text-ash">{f.label}</dt><dd className="mt-0.5 text-white">{f.value}</dd></div>)}</dl>
      {v.lists.map((l) => <div key={l.label}><p className="text-fine text-ash">{l.label}</p><ol className="mt-1 grid gap-1 text-meta text-silver">{l.items.map((i, n) => <li key={n}>{l.label === "Slides" ? i : `${n + 1}. ${i}`}</li>)}</ol></div>)}
      <dl className="grid gap-3 text-meta sm:grid-cols-3"><div><dt className="text-fine text-ash">Call to action</dt><dd className="mt-0.5 text-white">{v.cta ?? "None"}</dd></div><div><dt className="text-fine text-ash">Estimated cost</dt><dd className="mt-0.5 text-silver">{v.production.cost}</dd></div><div><dt className="text-fine text-ash">Estimated time</dt><dd className="mt-0.5 text-silver">{v.production.time}</dd></div></dl>
      {v.assets.length > 0 && <p className="text-fine text-ash">Assets: {v.assets.join(", ")}</p>}
    </div>
  );
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })); const a = document.createElement("a");
  a.href = url; a.download = `${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 60)}.txt`; a.click(); URL.revokeObjectURL(url);
}

function BriefView({ b }: { b: Record<string, unknown> }) {
  return <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words bg-obsidian p-3 text-meta text-white">{briefText(b)}</pre>;
}

function ApprovedConcepts({ d, act, token, reload }: { d: Data; act: Act; token: string; reload: () => void }) {
  const [open, setOpen] = useState<string | null>(null); const [busy, setBusy] = useState<string | null>(null); const [info, setInfo] = useState<Record<string, string>>({});
  if (!d.concepts?.length) return null;
  const briefOf = (id: string) => d.briefs.find((b) => b.approvalId === id);
  async function develop(id: string) {
    setBusy(id); const r = await adminFetch<{ message?: string; costPence?: number; inputTokens?: number; outputTokens?: number; existing?: boolean }>(token, "/api/admin/agents", { method: "POST", body: { op: "develop_brief", id } });
    setInfo((x) => ({ ...x, [id]: r.ok ? (r.data.existing ? "Already developed. Nothing was spent." : `Pack ready. ${r.data.inputTokens} tokens in, ${r.data.outputTokens} out, recorded cost ${r.data.costPence}p.`) : (r.data.message ?? r.data.error ?? "It did not work.") })); setBusy(null); reload();
  }
  const all = d.concepts.map((c) => packText(c.title, c.action_type, c.action, briefOf(c.id)?.brief ?? null)).join("\n\n----------------------------------------\n\n");
  return (
    <section aria-labelledby="ag-concepts">
      <div className="flex flex-wrap items-end justify-between gap-3"><h2 id="ag-concepts" className="t-sub">Approved concepts ({d.concepts.length})</h2><button type="button" className={btn("outline", "sm")} onClick={() => download("yaqeen-approved-concepts", all)}>Download all</button></div>
      <p className="mt-2 max-w-2xl text-meta text-silver">These are approved ideas. Press Develop to turn one into a production pack: script, storyboard, shot list, voiceover, typography, prompts, camera and editing notes and captions. A pack costs about 1p. Nothing is generated, posted or sent.</p>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {d.concepts.map((c) => { const b = briefOf(c.id); const v = describeProposal(c.action_type, c.action); return (
          <li key={c.id} className="py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <button type="button" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)} className="min-w-0 text-left"><span className="block text-fine text-ash">{v.kind}{b ? " · pack ready" : ""}</span><span className="block text-row font-medium text-white">{c.title}</span><span className="block text-meta text-silver">{v.fields.find((f) => f.label === "Hook")?.value ?? v.fields.find((f) => f.label === "The idea")?.value}</span></button>
              <div className="flex flex-wrap gap-2">
                {!b && <button type="button" disabled={busy === c.id} className={btn("primary", "sm")} onClick={() => develop(c.id)}>{busy === c.id ? "Developing…" : "Develop production pack"}</button>}
                <button type="button" className={btn("outline", "sm")} onClick={() => download(c.title, packText(c.title, c.action_type, c.action, b?.brief ?? null))}>Download</button>
              </div>
            </div>
            {info[c.id] && <p role="status" className="mt-2 text-fine text-silver">{info[c.id]}</p>}
            {open === c.id && <div className="mt-4 grid gap-4"><Preview type={c.action_type} action={c.action} />{b?.brief && <div><p className="text-fine text-ash">Production pack</p><BriefView b={b.brief} /></div>}</div>}
          </li>); })}
      </ul>
    </section>
  );
}

function ApprovalCard({ a, d, act, checked, onCheck }: { a: Approval; d: Data; act: Act; checked: boolean; onCheck: (v: boolean) => void }) {
  const [editing, setEditing] = useState(false);
  const [revise, setRevise] = useState(false);
  const [note, setNote] = useState("");
  const action = (a.action ?? a.payload ?? {}) as Record<string, unknown>;
  const [draft, setDraft] = useState(JSON.stringify(action, null, 2));
  const bound = Boolean(a.action_hash);
  return (
    <article className="border border-line p-4 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-fine text-ash">{nameOf(d, a.agent_key)} · {a.action_type ?? a.kind} · {dateTime(a.created_at)}{a.risk_level === "high" && " · high risk"}</p>
          <h3 className="mt-1 text-row font-medium text-white">{a.title}</h3>
        </div>
        {bound && a.risk_level !== "high" && <label className="flex min-h-11 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={checked} onChange={(e) => onCheck(e.target.checked)} />Select</label>}
      </header>
      <dl className="mt-4 grid gap-3 text-meta sm:grid-cols-2">
        <Row k="Why" v={a.reason} /><Row k="Expected benefit" v={a.expected_benefit} />
        <Row k="Cost to you" v={a.estimated_cost_pence == null ? "Not stated" : money(a.estimated_cost_pence)} /><Row k="Stock impact" v={a.inventory_impact ?? "None stated"} />
        <Row k="Risks" v={a.risks} /><Row k="Deadline" v={a.deadline} />
      </dl>
      <div className="mt-4">
        {!editing && <Preview type={a.action_type} action={action} />}
        <p className="mt-4 text-fine text-ash">{editing ? "Edit the exact action (advanced, JSON)" : "Advanced: the exact action, word for word"}</p>
        {editing ? <textarea aria-label="Edit the action (JSON)" value={draft} onChange={(e) => setDraft(e.target.value)} rows={8} className={`${field} mt-1 h-auto py-2 font-mono text-fine`} /> : (
          <details className="mt-1"><summary className="cursor-pointer text-fine text-silver">Show the raw action</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words bg-obsidian p-3 text-meta text-white">{Object.entries(action).map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`).join("\n")}</pre></details>
        )}
      </div>
      {a.evidence && <details className="mt-3"><summary className="cursor-pointer text-fine text-silver">Evidence</summary><pre className="mt-2 overflow-auto whitespace-pre-wrap text-fine text-ash">{JSON.stringify(a.evidence, null, 2)}</pre></details>}
      {revise && (
        <div className="mt-4 grid gap-2"><Field label="What should change?"><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={field} /></Field>
          <div className="flex gap-3"><button type="button" className={btn("primary", "sm")} onClick={() => act({ op: "revise", id: a.id, note }, "Sent back with your note.")}>Send back</button><button type="button" className={btn("outline", "sm")} onClick={() => setRevise(false)}>Cancel</button></div></div>
      )}
      {!revise && (
        <div className="mt-5 flex flex-wrap gap-3">
          {editing ? (
            <>
              <button type="button" className={btn("primary", "sm")} onClick={async () => { try { const r = await act({ op: "edit", id: a.id, action: JSON.parse(draft) }, "Edited. Review it again before approving."); if (r.ok) setEditing(false); } catch { /* invalid JSON: the button does nothing */ } }}>Save edit</button>
              <button type="button" className={btn("outline", "sm")} onClick={() => { setEditing(false); setDraft(JSON.stringify(action, null, 2)); }}>Cancel</button>
            </>
          ) : (
            <>
              <button type="button" disabled={!bound} className={btn("primary", "sm")} onClick={() => act({ op: "approve", id: a.id, hash: a.action_hash }, "Approved. Nothing has been sent or posted; do that yourself.")}>Approve this exact action</button>
              <button type="button" className={btn("outline", "sm")} onClick={() => setEditing(true)}>Edit</button>
              <button type="button" className={btn("outline", "sm")} onClick={() => setRevise(true)}>Ask for changes</button>
              <button type="button" className={btn("outline", "sm")} onClick={() => act({ op: "reject", id: a.id }, "Rejected.")}>Reject</button>
            </>
          )}
        </div>
      )}
      {!bound && <p className="mt-3 text-fine text-ash">This is a report with no action to approve. Read it, then reject to clear it.</p>}
    </article>
  );
}
const Row = ({ k, v }: { k: string; v?: string | null }) => <div><dt className="text-fine text-ash">{k}</dt><dd className="mt-0.5 text-silver">{v || "None stated"}</dd></div>;

function AgentList({ d, act, reload }: { d: Data; act: Act; reload: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [detail, setDetail] = useState<Record<string, string>>({});
  const token = useToken();
  const counts = d.agents.reduce<Record<string, number>>((m, a) => ({ ...m, [a.readiness.label]: (m[a.readiness.label] ?? 0) + 1 }), {});
  const p = d.global.provider;
  const providerLine = p.connected ? `Connected: a real request succeeded${p.lastSuccess ? ` on ${dateTime(p.lastSuccess)}` : ""}.` : p.keyPresent ? "Key added to the server, but no real request has succeeded yet. Press Test connection on an AI agent (costs about 1p)." : "No key is visible to this deployment.";
  async function test(key: string) {
    setBusy(key); const r = await adminFetch<{ message?: string; inputTokens?: number; outputTokens?: number; costPence?: number; model?: string }>(token, "/api/admin/agents", { method: "POST", body: { op: "connection_test", key } });
    setDetail((x) => ({ ...x, [key]: r.ok ? `Connected. ${r.data.model}: ${r.data.inputTokens} tokens in, ${r.data.outputTokens} out, recorded cost ${r.data.costPence}p.` : (r.data.message ?? r.data.error ?? "The test failed.") })); setBusy(null); reload();
  }
  async function run(key: string) {
    setBusy(key); const r = await act({ op: "run_now", key }, "Run requested."); setBusy(null);
    setDetail((x) => ({ ...x, [key]: r.ok ? "Run finished. See Approvals, the queue and spending below." : "Blocked. Open the agent to see why." }));
  }
  return (
    <section aria-labelledby="ag-list">
      <h2 id="ag-list" className="t-sub">The agents</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">An agent is only &quot;Operational&quot; after a real run has succeeded on a schedule with nothing missing. Nothing sends, posts or pays without your approval.</p>
      <p className="mt-4 text-meta text-silver"><span className="text-white">AI provider:</span> {providerLine}</p>
      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-fine text-ash" aria-label="Agents by state">{Object.entries(counts).map(([k, n]) => <li key={k}>{k}: <span className="tabular text-white">{n}</span></li>)}</ul>
      <details className="mt-3"><summary className="cursor-pointer text-fine text-ash">What the states mean</summary><dl className="mt-2 grid gap-1 text-fine text-silver sm:grid-cols-2">{STATE_HELP.map(([k, v]) => <div key={k}><dt className="text-white">{k}</dt><dd>{v}</dd></div>)}</dl></details>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {d.agents.map((a) => {
          const st = a.readiness.state; const canTest = a.engine === "model" && a.status === "active" && !a.emergencyStopped && st !== "not_configured" && !(a.readiness.blockers.length && st === "needs_connection");
          return (
            <li key={a.key}>
              <button type="button" aria-expanded={open === a.key} onClick={() => setOpen(open === a.key ? null : a.key)} className="flex min-h-14 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-left">
                <span className="min-w-0"><span className="block text-row font-medium text-white">{a.name}</span><span className="block text-fine text-ash">{a.engine === "rules" ? "Rules, no AI cost" : "Uses an AI model"} · {a.status === "active" ? "switched on" : "switched off"} · {money(a.spend.monthPence)} this month</span></span>
                <span className={`text-meta ${TONE[st] ?? "text-silver"}`}>{a.readiness.label}</span>
              </button>
              {(a.readiness.blockers.length > 0 || a.readiness.notes.length > 0) && <p className="pb-2 text-fine text-ash">{[...a.readiness.blockers, ...a.readiness.notes][0]}{a.readiness.blockers.length + a.readiness.notes.length > 1 ? ` (+${a.readiness.blockers.length + a.readiness.notes.length - 1} more)` : ""}</p>}
              <div className="flex flex-wrap items-center gap-2 pb-3">
                {a.status === "paused" && <button type="button" className={btn("outline", "sm")} onClick={() => act({ op: "agent_controls", key: a.key, status: "active" }, "Switched on.")}>Switch on</button>}
                {a.runnable && a.status === "active" && <button type="button" disabled={busy === a.key} className={btn("primary", "sm")} onClick={() => run(a.key)}>{busy === a.key ? "Running…" : "Run now"}</button>}
                {a.engine === "model" && <button type="button" disabled={busy === a.key || !canTest} className={btn("outline", "sm")} onClick={() => test(a.key)}>Test connection</button>}
                {a.draftsIn && <a href={a.draftsIn} className={btn("primary", "sm")}>Open drafting</a>}
                {detail[a.key] && <span role="status" className="text-fine text-silver">{detail[a.key]}</span>}
              </div>
              {open === a.key && <AgentPanel a={a} d={d} act={act} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AgentPanel({ a, d, act }: { a: Agent; d: Data; act: Act }) {
  const [monthly, setMonthly] = useState(pounds(a.caps.monthlyPence));
  const [daily, setDaily] = useState(pounds(a.caps.dailyPence));
  const [perRun, setPerRun] = useState(a.caps.perRunPence == null ? "" : pounds(a.caps.perRunPence));
  const [reqs, setReqs] = useState(String(a.caps.maxRequests));
  const [models, setModels] = useState<string[]>(a.allowedModels);
  const [level, setLevel] = useState(a.autonomy);
  const save = (extra: Record<string, unknown> = {}) => act({ op: "agent_controls", key: a.key, autonomy: level, monthlyPence: toPence(monthly) ?? 0, dailyPence: toPence(daily) ?? 0, perRunPence: toPence(perRun), maxRequests: Number(reqs), allowedModels: models, ...extra }, "Saved.");
  return (
    <div className="grid gap-6 pb-6">
      <p className="max-w-2xl text-meta text-silver">{a.objective}</p>
      {a.readiness.blockers.length > 0 && <div><p className="text-fine text-ash">Blocking it</p><ul className="mt-1 list-disc pl-5 text-meta text-silver">{a.readiness.blockers.map((b) => <li key={b}>{b}</li>)}</ul></div>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-meta">
        <Facts k="May read" v={a.dataSources} /><Facts k="May propose" v={a.tools} /><Facts k="Always needs your approval" v={a.approvalFor.length ? a.approvalFor : ["Everything it proposes"]} />
      </div>
      <details><summary className="cursor-pointer text-meta text-silver">What it may never do</summary><ul className="mt-2 list-disc pl-5 text-meta text-silver">{a.prohibited.map((p) => <li key={p}>{p}</li>)}</ul></details>
      {a.lastRun && <p className="text-meta text-silver">Last run: {a.lastRun.status} ({a.lastRun.trigger}) {dateTime(a.lastRun.at)}{a.lastRun.summary ? ` · ${a.lastRun.summary}` : ""}{a.lastRun.error ? ` · ${a.lastRun.error}` : ""}</p>}
      {a.engine === "model" && (
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Monthly limit (£)"><input inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} className={field} /></Field>
            <Field label="Daily limit (£)"><input inputMode="decimal" value={daily} onChange={(e) => setDaily(e.target.value)} className={field} /></Field>
            <Field label="Per run (£, blank for none)"><input inputMode="decimal" value={perRun} onChange={(e) => setPerRun(e.target.value)} className={field} /></Field>
            <Field label="Requests per run"><input inputMode="numeric" value={reqs} onChange={(e) => setReqs(e.target.value)} className={field} /></Field>
          </div>
          <fieldset className="grid gap-1"><legend className="text-meta text-silver">Models this agent may use</legend>
            <div className="flex flex-wrap gap-4">{d.global.prices.map((p) => <label key={p.model} className="flex min-h-11 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={models.includes(p.model)} onChange={(e) => setModels(e.target.checked ? [...models, p.model] : models.filter((m) => m !== p.model))} />{p.model} <span className="text-fine text-ash">(${p.inUsd}/${p.outUsd} per million tokens)</span></label>)}</div>
          </fieldset>
        </div>
      )}
      <Field label="How far it may go" hint="Level 0 watches only. Level 1 drafts for approval. Level 2 prepares an exact action for approval. No level acts on its own.">
        <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className={field}>{AUTONOMY_LABELS.slice(0, a.maxAutonomy + 1).map((l, i) => <option key={l} value={i}>{i}: {l}</option>)}</select>
      </Field>
      <div className="flex flex-wrap gap-3">
        {a.engine === "model" && <button type="button" className={btn("primary", "sm")} onClick={() => save()}>Save limits</button>}
        {a.engine === "rules" && <button type="button" className={btn("primary", "sm")} onClick={() => act({ op: "agent_controls", key: a.key, autonomy: level }, "Saved.")}>Save</button>}
        <button type="button" className={btn("outline", "sm")} onClick={() => save({ status: a.status === "active" ? "paused" : "active" })}>{a.status === "active" ? "Pause" : "Switch on"}</button>
        <button type="button" className={btn("outline", "sm")} onClick={() => act({ op: "run_now", key: a.key }, "Run requested.")}>Run now</button>
        <button type="button" className={btn("outline", "sm")} onClick={() => act({ op: "agent_stop", key: a.key, on: !a.emergencyStopped }, a.emergencyStopped ? "Stop lifted." : "Emergency-stopped.")}>{a.emergencyStopped ? "Lift emergency stop" : "Emergency stop"}</button>
      </div>
    </div>
  );
}
const Facts = ({ k, v }: { k: string; v: string[] }) => <div><p className="text-fine text-ash">{k}</p><ul className="mt-1 grid gap-0.5 text-silver">{v.map((x) => <li key={x}>{x}</li>)}</ul></div>;

function Spending({ d, act }: { d: Data; act: Act }) {
  const g = d.global;
  const [monthly, setMonthly] = useState(pounds(g.monthlyCapPence));
  const [daily, setDaily] = useState(pounds(g.dailyCapPence));
  const [prov, setProv] = useState(g.providerCaps.anthropic == null ? "" : pounds(g.providerCaps.anthropic));
  return (
    <section aria-labelledby="ag-spend">
      <h2 id="ag-spend" className="t-sub">Spending limits</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Limits are enforced inside the database before every AI request, not just displayed. A limit of £0 means nothing can be spent. Costs shown are estimates in pounds at a deliberately high exchange rate ({g.fxUsdToGbp} £ per $); the provider bills in dollars and its own dashboard is the source of truth. Set a spend limit in the provider&apos;s console too.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Field label="Overall monthly limit (£)"><input inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} className={field} /></Field>
        <Field label="Overall daily limit (£)"><input inputMode="decimal" value={daily} onChange={(e) => setDaily(e.target.value)} className={field} /></Field>
        <Field label="Anthropic monthly limit (£, blank for none)"><input inputMode="decimal" value={prov} onChange={(e) => setProv(e.target.value)} className={field} /></Field>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={btn("primary", "sm")} onClick={async () => { await act({ op: "global_caps", monthlyPence: toPence(monthly) ?? 0, dailyPence: toPence(daily) ?? 0 }, "Limits saved."); await act({ op: "provider_cap", provider: "anthropic", pence: toPence(prov) }, "Limits saved."); }}>Save limits</button>
      </div>
      <details className="mt-6"><summary className="cursor-pointer text-meta text-silver">Model prices used for estimates</summary>
        <div className="mt-3"><Table head={["Model", "Input $/M tokens", "Output $/M tokens", "Read on"]} caption="Model prices">{g.prices.map((p) => <tr key={p.model}><Td>{p.model}</Td><Td>{p.inUsd}</Td><Td>{p.outUsd}</Td><Td>{p.readOn}</Td></tr>)}</Table></div>
      </details>
    </section>
  );
}

function Queue({ d }: { d: Data }) {
  const c = d.jobs.counts;
  return (
    <section aria-labelledby="ag-queue">
      <h2 id="ag-queue" className="t-sub">Scheduled work and activity</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Jobs are stored in the database, so scheduled work does not depend on anyone&apos;s laptop. Failures retry later with a growing delay and are then marked dead for you to see.</p>
      <div className="mt-6 grid gap-6 sm:grid-cols-4">
        <Stat label="Queued" value={String(c.queued)} /><Stat label="Running" value={String(c.running)} /><Stat label="Dead" value={String(c.dead)} tone={c.dead ? "warn" : undefined} /><Stat label="Blocked" value={String(c.cancelled)} sub="Needed a provider or limit" />
      </div>
      {d.jobs.missed.length > 0 && <p role="alert" className="mt-4 border border-gold p-3 text-meta text-white">Missed: {d.jobs.missed.map((m) => `${nameOf(d, m.agent)} (due ${dateTime(m.slot)}, ${m.lateByHours}h late)`).join("; ")}. Check the scheduler secret and the cron log.</p>}
      <h3 className="mt-8 text-row font-medium text-white">Recent activity</h3>
      {d.activity.length === 0 ? <div className="mt-3"><Empty>No agent has run yet.</Empty></div> : (
        <div className="mt-3"><Table head={["When", "Agent", "What", "Result", "Cost"]} caption="Agent activity">{d.activity.map((r) => <tr key={r.id}><Td>{dateTime(r.started_at)}</Td><Td>{nameOf(d, r.agent_key)}</Td><Td>{r.workflow ?? r.trigger}</Td><Td><span className="text-silver">{r.status}{r.summary ? ` · ${r.summary}` : r.error ? ` · ${r.error}` : ""}</span></Td><Td>{money(r.est_cost_pence)}</Td></tr>)}</Table></div>
      )}
      {d.jobs.recent.length > 0 && (
        <details className="mt-6"><summary className="cursor-pointer text-meta text-silver">Job queue ({d.jobs.recent.length})</summary>
          <div className="mt-3"><Table head={["Created", "Agent", "Workflow", "Status", "Attempts", "Note"]} caption="Job queue">{d.jobs.recent.map((j) => <tr key={j.id}><Td>{dateTime(j.created_at)}</Td><Td>{nameOf(d, j.agent_key)}</Td><Td>{j.workflow}</Td><Td>{j.status}</Td><Td>{j.attempts}/{j.max_attempts}</Td><Td><span className="text-ash">{j.last_error ?? ""}</span></Td></tr>)}</Table></div>
        </details>
      )}
    </section>
  );
}
