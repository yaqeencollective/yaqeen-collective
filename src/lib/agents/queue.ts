import type { AdminDb } from "../admin-route";
import { isDue, lastSlot, parseSchedule } from "./schedule";

/**
 * Durable job queue (table `ai_jobs`). It lives in the database, so it works with every laptop off and survives restarts.
 *  - Enqueue is idempotent on `idempotency_key` (unique index): the same slot or the same approval can never create two jobs.
 *  - Claim is a conditional update ("queued and attempts unchanged"): of N workers racing for one job, exactly one wins.
 *  - A claim is a lease. A worker that dies leaves a running job whose lease expires; `recoverStale` re-queues it (or buries it).
 *  - Failures retry with exponential backoff up to `max_attempts`, then the job is `dead` and shows on the dashboard.
 * Nothing here talks to a model; handlers do, and they go through generate() and the spend guard.
 */
export type Job = { id: string; agent_key: string; kind: string; workflow: string; payload: Record<string, unknown>; status: string; run_after: string; attempts: number; max_attempts: number; idempotency_key: string; locked_by: string | null; locked_until: string | null; last_error: string | null; created_at: string };
export type EnqueueInput = { agentKey: string; workflow: string; kind?: "scheduled" | "manual" | "event" | "approval"; idempotencyKey: string; runAfter?: Date; payload?: Record<string, unknown>; maxAttempts?: number };

export const LEASE_MS = 5 * 60_000;
export const BACKOFF_BASE_MS = 5 * 60_000;
export const BACKOFF_MAX_MS = 6 * 3_600_000;

/** 5 min, 20 min, 80 min ... capped at 6 h. attempt = the number of attempts already made (1 = first failure). */
export const backoffMs = (attempt: number) => Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 4 ** Math.max(0, attempt - 1));

/** Error text stored with a job: short, one line, no URLs or key-shaped strings. */
export function sanitizeError(e: unknown): string {
  const raw = String((e as { message?: string } | null)?.message ?? e ?? "error");
  return raw.replace(/\s+/g, " ").replace(/https?:\/\/\S+/g, "[url]").replace(/\b(sk|pk|rk|whsec)[-_][A-Za-z0-9_-]{8,}/g, "[redacted]").replace(/Bearer\s+\S+/gi, "Bearer [redacted]").slice(0, 300);
}

export async function enqueue(db: AdminDb, j: EnqueueInput): Promise<{ created: boolean; id: string | null }> {
  const { data, error } = await db.from("ai_jobs").insert({
    agent_key: j.agentKey, workflow: j.workflow, kind: j.kind ?? "scheduled", idempotency_key: j.idempotencyKey,
    run_after: (j.runAfter ?? new Date()).toISOString(), payload: j.payload ?? {}, max_attempts: j.maxAttempts ?? 3,
  }).select("id").single();
  if (error || !data) {
    const dup = /duplicate|unique/i.test(String((error as { message?: string } | null)?.message ?? ""));
    if (dup) { const { data: ex } = await db.from("ai_jobs").select("id").eq("idempotency_key", j.idempotencyKey).maybeSingle(); return { created: false, id: ex?.id ?? null }; }
    throw new Error("Could not queue the job.");
  }
  return { created: true, id: data.id };
}

/** Returns one claimed job (leased to `worker`) or null. Safe to call from many workers at once. */
export async function claimNext(db: AdminDb, worker: string, now: Date, leaseMs = LEASE_MS): Promise<Job | null> {
  const { data: due } = await db.from("ai_jobs").select("id,attempts,max_attempts").eq("status", "queued").lte("run_after", now.toISOString()).order("run_after", { ascending: true }).limit(10);
  for (const c of (due ?? []) as { id: string; attempts: number; max_attempts: number }[]) {
    if (c.attempts >= c.max_attempts) continue;
    const { data: won } = await db.from("ai_jobs")
      .update({ status: "running", locked_by: worker, locked_until: new Date(now.getTime() + leaseMs).toISOString(), attempts: c.attempts + 1 })
      .eq("id", c.id).eq("status", "queued").eq("attempts", c.attempts)
      .select("*").maybeSingle();
    if (won) return won as Job;
  }
  return null;
}

export async function complete(db: AdminDb, job: Pick<Job, "id">, runId: string | null, now: Date): Promise<void> {
  await db.from("ai_jobs").update({ status: "succeeded", finished_at: now.toISOString(), locked_by: null, locked_until: null, last_error: null, run_id: runId }).eq("id", job.id).eq("status", "running");
}

/** Failure: retry later with backoff, or bury it once attempts are used up. */
export async function fail(db: AdminDb, job: Pick<Job, "id" | "attempts" | "max_attempts">, err: unknown, now: Date): Promise<"retry" | "dead"> {
  const dead = job.attempts >= job.max_attempts;
  await db.from("ai_jobs").update(dead
    ? { status: "dead", finished_at: now.toISOString(), locked_by: null, locked_until: null, last_error: sanitizeError(err) }
    : { status: "queued", run_after: new Date(now.getTime() + backoffMs(job.attempts)).toISOString(), locked_by: null, locked_until: null, last_error: sanitizeError(err) })
    .eq("id", job.id).eq("status", "running");
  return dead ? "dead" : "retry";
}

/** A worker that died mid-job leaves a running job with an expired lease. Re-queue it, or bury it if it has used every attempt. */
export async function recoverStale(db: AdminDb, now: Date): Promise<number> {
  const { data } = await db.from("ai_jobs").select("id,attempts,max_attempts").eq("status", "running").lt("locked_until", now.toISOString()).limit(50);
  let n = 0;
  for (const j of (data ?? []) as Pick<Job, "id" | "attempts" | "max_attempts">[]) {
    const dead = j.attempts >= j.max_attempts;
    const { data: ok } = await db.from("ai_jobs").update(dead
      ? { status: "dead", finished_at: now.toISOString(), locked_by: null, locked_until: null, last_error: "The worker stopped before finishing and no attempts were left." }
      : { status: "queued", run_after: now.toISOString(), locked_by: null, locked_until: null, last_error: "The worker stopped before finishing; queued again." })
      .eq("id", j.id).eq("status", "running").lt("locked_until", now.toISOString()).select("id").maybeSingle();
    if (ok) n++;
  }
  return n;
}

/** Thrown by a handler when work cannot proceed for a reason a retry will not fix (no provider, cap reached, agent paused). The job is cancelled with the reason, not retried. */
export class BlockedError extends Error {}
export type Handler = (job: Job) => Promise<{ runId: string | null }>;
export type ProcessResult = { processed: number; succeeded: number; retried: number; dead: number; recovered: number; unknownWorkflow: number; blocked: number };

/** Works through due jobs, up to `limit`, then stops. `handlers` maps `${agent}:${workflow}` to code; an unknown workflow is buried, not retried. */
export async function processQueue(db: AdminDb, handlers: Record<string, Handler>, opts: { worker: string; now?: Date; limit?: number }): Promise<ProcessResult> {
  const now = opts.now ?? new Date();
  const out: ProcessResult = { processed: 0, succeeded: 0, retried: 0, dead: 0, recovered: await recoverStale(db, now), unknownWorkflow: 0, blocked: 0 };
  for (let i = 0; i < (opts.limit ?? 10); i++) {
    const job = await claimNext(db, opts.worker, now);
    if (!job) break;
    out.processed++;
    const h = handlers[`${job.agent_key}:${job.workflow}`];
    if (!h) { await fail(db, { ...job, attempts: job.max_attempts }, new Error("No handler for this workflow"), now); out.unknownWorkflow++; out.dead++; continue; }
    try { const r = await h(job); await complete(db, job, r.runId, now); out.succeeded++; }
    catch (e) {
      if (e instanceof BlockedError) { await db.from("ai_jobs").update({ status: "cancelled", finished_at: now.toISOString(), locked_by: null, locked_until: null, last_error: sanitizeError(e) }).eq("id", job.id).eq("status", "running"); out.blocked++; continue; }
      if ((await fail(db, job, e, now)) === "dead") out.dead++; else out.retried++;
    }
  }
  return out;
}

// ───────────────────────────────────────────────────────────────────────── scheduling and missed-run detection

export type ScheduleRow = { agent_key: string; cron: string; enabled: boolean; workflow?: string | null };

/** One idempotent job per schedule slot: the key names the agent and the slot, so a second wake-up for the same slot adds nothing. */
export const slotKey = (agent: string, workflow: string, slot: Date) => `sched:${agent}:${workflow}:${slot.toISOString().slice(0, 13)}`;

/** Queues a job for every enabled schedule whose latest slot has passed with no job for it. Returns what it created. */
export async function enqueueDue(db: AdminDb, schedules: ScheduleRow[], defaultWorkflow: (agent: string) => string | null, now: Date): Promise<{ queued: string[]; skipped: string[]; unreadable: string[] }> {
  const out = { queued: [] as string[], skipped: [] as string[], unreadable: [] as string[] };
  for (const s of schedules) {
    if (!s.enabled) continue;
    const parsed = parseSchedule(s.cron);
    const workflow = s.workflow ?? defaultWorkflow(s.agent_key);
    if (!parsed || !workflow) { out.unreadable.push(s.agent_key); continue; }
    const slot = lastSlot(parsed, now);
    const r = await enqueue(db, { agentKey: s.agent_key, workflow, kind: "scheduled", idempotencyKey: slotKey(s.agent_key, workflow, slot), runAfter: now });
    (r.created ? out.queued : out.skipped).push(s.agent_key);
  }
  return out;
}

/**
 * Missed-run detection: a schedule whose latest slot passed more than `graceMs` ago with no scheduled run since is "missed".
 * The daily platform wake-up normally runs a slot within hours, so the default grace is 26 hours (one day plus slack).
 */
export function missedRuns(schedules: ScheduleRow[], lastScheduledRun: Record<string, string | null>, now: Date, graceMs = 26 * 3_600_000): { agent: string; slot: string; lateByHours: number }[] {
  const out: { agent: string; slot: string; lateByHours: number }[] = [];
  for (const s of schedules) {
    if (!s.enabled) continue;
    const p = parseSchedule(s.cron);
    if (!p) continue;
    if (!isDue(p, lastScheduledRun[s.agent_key] ?? null, now)) continue;
    const slot = lastSlot(p, now);
    const late = now.getTime() - slot.getTime();
    if (late > graceMs) out.push({ agent: s.agent_key, slot: slot.toISOString(), lateByHours: Math.round(late / 3_600_000) });
  }
  return out;
}
