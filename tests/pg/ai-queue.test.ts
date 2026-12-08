import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";
import { approve, approveBatch, edit, hashAction, propose, reject, requestRevision } from "../../src/lib/agents/approvals";
import { backoffMs, claimNext, complete, enqueue, enqueueDue, fail, missedRuns, processQueue, recoverStale, sanitizeError, slotKey } from "../../src/lib/agents/queue";

/** The durable queue and the bound approvals against real PostgreSQL, including racing workers. */
describe.skipIf(!hasPg)("durable queue and approval binding (PostgreSQL)", () => {
  let db: TestDb; let adb: ReturnType<typeof pgAdapter>;
  const T0 = new Date("2026-12-08T10:00:00Z");
  beforeAll(async () => { db = await createTestDb(30); adb = pgAdapter(db); }, 120_000);
  afterAll(async () => { await db?.drop(); });
  let n = 0; const key = () => `test-job-${++n}-${Math.random().toString(36).slice(2, 8)}`;
  const job = (id: string) => db.one<{ status: string; attempts: number; last_error: string | null; run_after: Date; locked_by: string | null }>("select status, attempts, last_error, run_after, locked_by from ai_jobs where id=$1", [id]);

  it("enqueue is idempotent: the same key creates one job", async () => {
    const k = key();
    const a = await enqueue(adb, { agentKey: "insights", workflow: "weekly_report", idempotencyKey: k });
    const b = await Promise.all(Array.from({ length: 6 }, () => enqueue(adb, { agentKey: "insights", workflow: "weekly_report", idempotencyKey: k })));
    expect(a.created).toBe(true);
    expect(b.every((x) => !x.created && x.id === a.id)).toBe(true);
    expect((await db.one<{ n: number }>("select count(*)::int n from ai_jobs where idempotency_key=$1", [k])).n).toBe(1);
  });
  it("20 workers racing for 5 jobs: every job is claimed exactly once", async () => {
    await db.q("delete from ai_jobs");
    for (let i = 0; i < 5; i++) await enqueue(adb, { agentKey: "insights", workflow: "weekly_report", idempotencyKey: key(), runAfter: T0 });
    const claims = await Promise.all(Array.from({ length: 20 }, (_, i) => claimNext(adb, `w${i}`, T0)));
    const won = claims.filter(Boolean) as { id: string; attempts: number }[];
    expect(won).toHaveLength(5);
    expect(new Set(won.map((j) => j.id)).size).toBe(5);
    expect(won.every((j) => j.attempts === 1)).toBe(true);
  });
  it("does not claim a job that is not due yet", async () => {
    await db.q("delete from ai_jobs");
    await enqueue(adb, { agentKey: "insights", workflow: "weekly_report", idempotencyKey: key(), runAfter: new Date(T0.getTime() + 3600_000) });
    expect(await claimNext(adb, "w", T0)).toBeNull();
    expect(await claimNext(adb, "w", new Date(T0.getTime() + 3600_001))).not.toBeNull();
  });
  it("retries with exponential backoff, then buries the job after its last attempt", async () => {
    await db.q("delete from ai_jobs");
    const { id } = await enqueue(adb, { agentKey: "insights", workflow: "weekly_report", idempotencyKey: key(), runAfter: T0, maxAttempts: 3 });
    let now = T0;
    for (const expectBackoff of [backoffMs(1), backoffMs(2)]) {
      const j = (await claimNext(adb, "w", now))!;
      expect(await fail(adb, j, new Error("boom https://x.example/secret?token=abc sk-live-abcdefgh12345"), now)).toBe("retry");
      const row = await job(id!);
      expect(row.status).toBe("queued");
      expect(row.run_after.getTime() - now.getTime()).toBe(expectBackoff);
      expect(row.last_error).not.toMatch(/sk-live|x\.example/);
      expect(await claimNext(adb, "w", now)).toBeNull(); // not before the backoff has passed
      now = new Date(row.run_after.getTime());
    }
    const last = (await claimNext(adb, "w", now))!;
    expect(last.attempts).toBe(3);
    expect(await fail(adb, last, new Error("still failing"), now)).toBe("dead");
    expect((await job(id!)).status).toBe("dead");
    expect(await claimNext(adb, "w", new Date(now.getTime() + 99 * 3600_000))).toBeNull();
  });
  it("recovers a job whose worker died: re-queued while attempts remain, buried when none do", async () => {
    await db.q("delete from ai_jobs");
    const a = (await enqueue(adb, { agentKey: "insights", workflow: "weekly_report", idempotencyKey: key(), runAfter: T0, maxAttempts: 2 })).id!;
    await claimNext(adb, "dead-worker", T0);
    expect(await recoverStale(adb, new Date(T0.getTime() + 60_000))).toBe(0); // lease still valid
    expect(await recoverStale(adb, new Date(T0.getTime() + 6 * 60_000))).toBe(1);
    expect((await job(a)).status).toBe("queued");
    await claimNext(adb, "dead-worker-2", new Date(T0.getTime() + 6 * 60_000)); // attempt 2 of 2
    expect(await recoverStale(adb, new Date(T0.getTime() + 20 * 60_000))).toBe(1);
    expect((await job(a)).status).toBe("dead");
  });
  it("processQueue: runs handlers, retries failures, buries unknown workflows, and never double-runs under parallel workers", async () => {
    await db.q("delete from ai_jobs");
    const ids: string[] = [];
    for (let i = 0; i < 6; i++) ids.push((await enqueue(adb, { agentKey: "insights", workflow: "weekly_report", idempotencyKey: key(), runAfter: T0 })).id!);
    const bad = (await enqueue(adb, { agentKey: "insights", workflow: "does_not_exist", idempotencyKey: key(), runAfter: T0 })).id!;
    const ran: string[] = [];
    const handlers = { "insights:weekly_report": async (j: { id: string }) => { ran.push(j.id); await new Promise((r) => setTimeout(r, 5)); return { runId: null }; } };
    const results = await Promise.all(Array.from({ length: 4 }, (_, i) => processQueue(adb, handlers, { worker: `p${i}`, now: T0, limit: 10 })));
    expect(ran.sort()).toEqual([...ids].sort()); // each exactly once
    expect(results.reduce((a, r) => a + r.succeeded, 0)).toBe(6);
    expect((await job(bad)).status).toBe("dead");
  });
  it("a handler that throws is retried later, not lost", async () => {
    await db.q("delete from ai_jobs");
    const { id } = await enqueue(adb, { agentKey: "insights", workflow: "weekly_report", idempotencyKey: key(), runAfter: T0 });
    const r = await processQueue(adb, { "insights:weekly_report": async () => { throw new Error("provider down"); } }, { worker: "p", now: T0 });
    expect(r).toMatchObject({ processed: 1, retried: 1, succeeded: 0 });
    expect((await job(id!)).status).toBe("queued");
  });
  it("complete() only finishes a job that is still running", async () => {
    await db.q("delete from ai_jobs");
    const { id } = await enqueue(adb, { agentKey: "insights", workflow: "weekly_report", idempotencyKey: key(), runAfter: T0 });
    await complete(adb, { id: id! }, null, T0);
    expect((await job(id!)).status).toBe("queued"); // not running, so unchanged
  });

  it("scheduling queues one job per slot however many times the wake-up fires, and a new slot queues a new job", async () => {
    await db.q("delete from ai_jobs");
    const sch = [{ agent_key: "insights", cron: "weekly@1@6", enabled: true }, { agent_key: "finance", cron: "weekly@1@6", enabled: false }, { agent_key: "content", cron: "garbage", enabled: true }];
    const mon = new Date("2026-12-07T06:30:00Z");
    const wf = (a: string) => (a === "insights" ? "weekly_report" : null);
    const a = await enqueueDue(adb, sch, wf, mon);
    const b = await enqueueDue(adb, sch, wf, new Date("2026-12-07T18:00:00Z"));
    expect(a).toEqual({ queued: ["insights"], skipped: [], unreadable: ["content"] });
    expect(b.queued).toEqual([]); expect(b.skipped).toEqual(["insights"]);
    const next = await enqueueDue(adb, sch, wf, new Date("2026-12-14T06:05:00Z"));
    expect(next.queued).toEqual(["insights"]);
    expect((await db.one<{ n: number }>("select count(*)::int n from ai_jobs")).n).toBe(2);
    expect(slotKey("insights", "weekly_report", new Date("2026-12-07T06:00:00Z"))).toBe("sched:insights:weekly_report:2026-12-07T06");
  });

  describe("approvals bound to the exact action", () => {
    const action = { channel: "instagram", caption: "Eid thobe, white", day: "2026-12-12" };
    const proposeOne = (a: Record<string, unknown> = action, risk: "low" | "normal" | "high" = "normal") => propose(adb, { agentKey: "content", kind: "social_post", title: "Post", actionType: "post", action: a, reason: "Weekly plan", riskLevel: risk });
    const row = (id: string) => db.one<{ status: string; approved_hash: string | null; action_hash: string; decided_by: string | null; revision_note: string | null; revision_requested: boolean }>("select status, approved_hash, action_hash, decided_by, revision_note, revision_requested from ai_approvals where id=$1", [id]);

    it("hashes canonically: key order does not matter, content does", () => {
      expect(hashAction({ a: 1, b: [1, { c: 2 }] })).toBe(hashAction({ b: [1, { c: 2 }], a: 1 }));
      expect(hashAction({ a: 1 })).not.toBe(hashAction({ a: 2 }));
      expect(hashAction({ a: 1 })).toMatch(/^[0-9a-f]{64}$/);
    });
    it("approves the exact action that was reviewed", async () => {
      const p = await proposeOne();
      expect(await approve(adb, p.id, p.hash, "u1")).toEqual({ ok: true });
      expect(await row(p.id)).toMatchObject({ status: "approved", approved_hash: p.hash, decided_by: "admin:u1" });
    });
    it("refuses approval of an action that was edited after the reviewer loaded it", async () => {
      const p = await proposeOne();
      const e = await edit(adb, p.id, { ...action, caption: "Something else entirely" });
      expect(e.ok && e.hash).not.toBe(p.hash);
      expect(await approve(adb, p.id, p.hash, "u1")).toMatchObject({ ok: false, code: "decided" });
      expect((await row(p.id)).status).toBe("proposed");
      expect(await approve(adb, p.id, (e as { hash: string }).hash, "u1")).toEqual({ ok: true });
    });
    it("two reviewers racing: exactly one decision wins", async () => {
      const p = await proposeOne();
      const rs = await Promise.all([approve(adb, p.id, p.hash, "a"), reject(adb, p.id, "b"), approve(adb, p.id, p.hash, "c"), reject(adb, p.id, "d")]);
      expect(rs.filter((r) => r.ok)).toHaveLength(1);
    });
    it("a decided action cannot be edited, and the database itself refuses a tampered hash", async () => {
      const p = await proposeOne();
      await approve(adb, p.id, p.hash, "u1");
      expect(await edit(adb, p.id, { ...action, caption: "swapped after approval" })).toMatchObject({ ok: false });
      await expect(db.q("update ai_approvals set action = '{\"x\":1}'::jsonb where id=$1", [p.id])).rejects.toThrow(/cannot be changed/);
      const q = await proposeOne({ other: 1 });
      await expect(db.q("update ai_approvals set status='approved', approved_hash=$2, decided_by='x', decided_at=now() where id=$1", [q.id, "0".repeat(64)])).rejects.toThrow(/exact reviewed action/);
    });
    it("a revision request closes the item with a note and a new proposal supersedes it", async () => {
      const p = await proposeOne();
      expect(await requestRevision(adb, p.id, "  ", "u1")).toMatchObject({ ok: false, code: "invalid" });
      expect(await requestRevision(adb, p.id, "Shorter caption, no emoji", "u1")).toEqual({ ok: true });
      expect(await row(p.id)).toMatchObject({ status: "rejected", revision_requested: true, revision_note: "Shorter caption, no emoji" });
      const next = await propose(adb, { agentKey: "content", kind: "social_post", title: "Post v2", actionType: "post", action: { ...action, caption: "Eid thobe" }, supersedes: p.id });
      expect((await db.one<{ supersedes: string }>("select supersedes from ai_approvals where id=$1", [next.id])).supersedes).toBe(p.id);
    });
    it("batch approval binds each item to its hash and never approves high-risk items", async () => {
      const a = await proposeOne({ n: 1 }, "low"), b = await proposeOne({ n: 2 }, "normal"), c = await proposeOne({ n: 3 }, "high"), d = await proposeOne({ n: 4 }, "low");
      await edit(adb, d.id, { n: 44 }); // d changes after the reviewer loaded it
      const r = await approveBatch(adb, [a, b, c, d].map((x) => ({ id: x.id, hash: x.hash })), "u1");
      expect(r.approved.sort()).toEqual([a.id, b.id].sort());
      expect(r.refused.map((x) => x.id).sort()).toEqual([c.id, d.id].sort());
      expect((await row(c.id)).status).toBe("proposed");
      expect((await row(d.id)).status).toBe("proposed");
    });
    it("a malformed hash is rejected before touching the database", async () => {
      const p = await proposeOne();
      expect(await approve(adb, p.id, "nope", "u1")).toMatchObject({ ok: false, code: "invalid" });
    });
  });
});

describe("queue helpers (pure)", () => {
  it("backoff grows 4x and is capped at 6 hours", () => {
    expect([1, 2, 3].map(backoffMs)).toEqual([300_000, 1_200_000, 4_800_000]);
    expect(backoffMs(10)).toBe(6 * 3_600_000);
  });
  it("error text is one short line without URLs or key-shaped strings", () => {
    const s = sanitizeError(new Error("call https://api.example.com/x?k=1 failed\nBearer abc123 sk-ant-abcdefghijk " + "z".repeat(500)));
    expect(s).not.toMatch(/https?:|abc123|sk-ant|\n/);
    expect(s.length).toBeLessThanOrEqual(300);
  });
  it("detects missed runs only beyond the grace window and only for enabled readable schedules", () => {
    const now = new Date("2026-12-09T12:00:00Z"); // Wednesday; last Monday 06:00 slot is 54h ago
    const sch = [{ agent_key: "insights", cron: "weekly@1@6", enabled: true }, { agent_key: "finance", cron: "weekly@1@6", enabled: false }, { agent_key: "x", cron: "bad", enabled: true }];
    expect(missedRuns(sch, { insights: null }, now)).toEqual([{ agent: "insights", slot: "2026-12-07T06:00:00.000Z", lateByHours: 54 }]);
    expect(missedRuns(sch, { insights: "2026-12-07T06:01:00Z" }, now)).toEqual([]); // it ran
    expect(missedRuns(sch, { insights: null }, new Date("2026-12-07T20:00:00Z"))).toEqual([]); // 14h late is inside the 26h grace
  });
});
