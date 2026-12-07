import type { AdminDb } from "../admin-route";
import { adminAlert } from "../email-templates";
import { deliver } from "../email";
import { buildDigest, type DigestInput } from "./digest";
import { isDue, parseSchedule, weekKey } from "./schedule";

/**
 * Agent runner. Honest about what exists:
 *  - "rules" agents run on deterministic code from data we already hold. They cost nothing and need no model.
 *  - "model" agents would need a model provider and a spending cap. None is wired up, so they refuse to run rather than pretend.
 * Every run is recorded in `ai_runs`; every result is a proposal in `ai_approvals` (the founder decides); nothing is sent to a customer.
 */
export const AGENT_ENGINES: Record<string, "rules" | "model"> = { insights: "rules", content: "model", creators: "model", wholesale: "model", ramadan: "model" };

export type RunDeps = {
  now?: Date;
  gather: (db: AdminDb, now: Date) => Promise<DigestInput>;
  ownerEmail: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
};
export type RunResult = { ok: true; runId: string; summary: string; emailed: boolean } | { ok: false; error: string; status: number };

export async function runAgent(db: AdminDb, key: string, trigger: "manual" | "schedule", deps: RunDeps): Promise<RunResult> {
  const now = deps.now ?? new Date();
  const { data: agent } = await db.from("ai_agents").select("key,name,status").eq("key", key).maybeSingle();
  if (!agent) return { ok: false, error: "Unknown agent.", status: 404 };
  if (agent.status !== "active") return { ok: false, error: "Switch the agent on first.", status: 409 };
  if (AGENT_ENGINES[key] !== "rules") return { ok: false, error: "This agent needs an AI model provider and a spending limit, which are not connected yet, so it cannot run.", status: 409 };

  const { data: run, error: runErr } = await db.from("ai_runs").insert({ agent_key: key, trigger }).select("id").single();
  if (runErr || !run) return { ok: false, error: "Could not start the run.", status: 500 };
  try {
    const d = buildDigest(await deps.gather(db, now));
    const { error: aErr } = await db.from("ai_approvals").insert({ agent_key: key, run_id: run.id, kind: "report", title: d.title, payload: { summary: d.summary, actions: d.actions, facts: d.facts } });
    if (aErr) throw new Error("Could not save the report.");
    // Email the owner only for scheduled runs, once per week even if the cron retries.
    let emailed = false;
    if (trigger === "schedule") {
      const mail = adminAlert({ subject: d.title, lines: d.lines.filter((l) => l !== ""), link: `${deps.env?.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com"}/admin/insights` });
      const r = await deliver(db, "agent_digest", { to: deps.ownerEmail, subject: mail.subject, text: mail.text, html: mail.html }, { env: deps.env, fetchImpl: deps.fetchImpl, dedupeKey: `agent_digest:${key}:${weekKey(now)}` });
      emailed = r.sent;
    }
    await db.from("ai_runs").update({ status: "succeeded", summary: d.summary.slice(0, 900), finished_at: new Date().toISOString() }).eq("id", run.id);
    return { ok: true, runId: run.id, summary: d.summary, emailed };
  } catch (e) {
    await db.from("ai_runs").update({ status: "failed", error: String((e as Error).message ?? e).slice(0, 900), finished_at: new Date().toISOString() }).eq("id", run.id);
    return { ok: false, error: "The run failed. The reason is saved with the run.", status: 500 };
  }
}

/** Runs every enabled schedule that is due. Safe to call as often as you like: a slot that has already run is skipped. */
export async function runDue(db: AdminDb, deps: RunDeps): Promise<{ ran: string[]; skipped: string[]; failed: string[] }> {
  const now = deps.now ?? new Date();
  const out = { ran: [] as string[], skipped: [] as string[], failed: [] as string[] };
  const { data: schedules } = await db.from("ai_schedules").select("agent_key,cron").eq("enabled", true);
  for (const s of (schedules ?? []) as { agent_key: string; cron: string }[]) {
    const parsed = parseSchedule(s.cron);
    if (!parsed) { out.failed.push(`${s.agent_key}: unreadable schedule`); continue; }
    const { data: last } = await db.from("ai_runs").select("started_at").eq("agent_key", s.agent_key).eq("trigger", "schedule").order("started_at", { ascending: false }).limit(1);
    if (!isDue(parsed, last?.[0]?.started_at ?? null, now)) { out.skipped.push(s.agent_key); continue; }
    const r = await runAgent(db, s.agent_key, "schedule", deps);
    (r.ok ? out.ran : out.failed).push(r.ok ? s.agent_key : `${s.agent_key}: ${r.error}`);
  }
  return out;
}
