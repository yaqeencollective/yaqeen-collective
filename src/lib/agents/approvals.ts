import { createHash } from "node:crypto";
import type { AdminDb } from "../admin-route";

/**
 * Approvals are bound to the exact action that was on screen. The reviewed action is stored with its SHA-256; deciding means
 * "I approve the action with THIS hash". If the action changed after the reviewer loaded it (an edit, a regeneration) the hash no
 * longer matches and the approval is refused, so nobody can approve one thing and have another executed. The database enforces the
 * same rule in a trigger (migration 017), so it holds even if this code is bypassed. Approving never executes anything.
 */
export function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
}
export const hashAction = (action: unknown): string => createHash("sha256").update(canonical(action)).digest("hex");

export type Proposal = {
  agentKey: string; runId?: string | null;
  kind: "email_draft" | "social_post" | "creator_outreach" | "wholesale_outreach" | "price_change" | "product_copy" | "report" | "other";
  title: string; actionType: string; action: Record<string, unknown>;
  reason?: string; evidence?: Record<string, unknown>; expectedBenefit?: string; estimatedCostPence?: number;
  inventoryImpact?: string; risks?: string; deadline?: string; riskLevel?: "low" | "normal" | "high"; supersedes?: string | null;
};

export async function propose(db: AdminDb, p: Proposal): Promise<{ id: string; hash: string }> {
  const hash = hashAction(p.action);
  const { data, error } = await db.from("ai_approvals").insert({
    agent_key: p.agentKey, run_id: p.runId ?? null, kind: p.kind, title: p.title.slice(0, 160), payload: p.action, action: p.action, action_type: p.actionType.slice(0, 60), action_hash: hash,
    reason: p.reason?.slice(0, 1000) ?? null, evidence: p.evidence ?? null, expected_benefit: p.expectedBenefit?.slice(0, 500) ?? null, estimated_cost_pence: p.estimatedCostPence ?? null,
    inventory_impact: p.inventoryImpact?.slice(0, 300) ?? null, risks: p.risks?.slice(0, 500) ?? null, deadline: p.deadline ?? null, risk_level: p.riskLevel ?? "normal", supersedes: p.supersedes ?? null,
  }).select("id").single();
  if (error || !data) throw new Error("Could not save the proposal.");
  return { id: data.id, hash };
}

export type Decision = { ok: true } | { ok: false; code: "changed" | "decided" | "high_risk" | "invalid"; message: string };
const DECIDED = { ok: false as const, code: "decided" as const, message: "That item has already been decided or was changed since you opened it. Reload and review it again." };

/** Approve exactly the action whose hash the reviewer saw. Zero rows updated means it changed or was already decided. */
export async function approve(db: AdminDb, id: string, seenHash: string, userId: string, now = new Date()): Promise<Decision> {
  if (!/^[0-9a-f]{64}$/.test(seenHash)) return { ok: false, code: "invalid", message: "Missing the reviewed action." };
  const { data } = await db.from("ai_approvals").update({ status: "approved", approved_hash: seenHash, decided_by: `admin:${userId}`, decided_at: now.toISOString() })
    .eq("id", id).eq("status", "proposed").eq("action_hash", seenHash).select("id").maybeSingle();
  return data ? { ok: true } : DECIDED;
}

export async function reject(db: AdminDb, id: string, userId: string, now = new Date()): Promise<Decision> {
  const { data } = await db.from("ai_approvals").update({ status: "rejected", decided_by: `admin:${userId}`, decided_at: now.toISOString() }).eq("id", id).eq("status", "proposed").select("id").maybeSingle();
  return data ? { ok: true } : DECIDED;
}

/** "Ask for changes": the item is closed as rejected with a note; the agent (or the founder) files a new proposal that supersedes it. */
export async function requestRevision(db: AdminDb, id: string, note: string, userId: string, now = new Date()): Promise<Decision> {
  const clean = note.trim().slice(0, 500);
  if (clean.length < 3) return { ok: false, code: "invalid", message: "Say what should change." };
  const { data } = await db.from("ai_approvals").update({ status: "rejected", revision_requested: true, revision_note: clean, decided_by: `admin:${userId}`, decided_at: now.toISOString() }).eq("id", id).eq("status", "proposed").select("id").maybeSingle();
  return data ? { ok: true } : DECIDED;
}

/** Edit while still proposed: the action and its hash change together, so any reviewer holding the old hash can no longer approve it. */
export async function edit(db: AdminDb, id: string, action: Record<string, unknown>): Promise<{ ok: true; hash: string } | { ok: false; message: string }> {
  const hash = hashAction(action);
  const { data } = await db.from("ai_approvals").update({ action, payload: action, action_hash: hash }).eq("id", id).eq("status", "proposed").select("id").maybeSingle();
  return data ? { ok: true, hash } : { ok: false, message: "That item has already been decided." };
}

/** Batch approval is for low and normal risk only, each item still bound to the hash the reviewer saw. High risk is always one at a time. */
export async function approveBatch(db: AdminDb, items: { id: string; hash: string }[], userId: string): Promise<{ approved: string[]; refused: { id: string; message: string }[] }> {
  const out = { approved: [] as string[], refused: [] as { id: string; message: string }[] };
  for (const it of items.slice(0, 50)) {
    const { data: row } = await db.from("ai_approvals").select("id,risk_level,status").eq("id", it.id).maybeSingle();
    if (!row) { out.refused.push({ id: it.id, message: "Not found." }); continue; }
    if (row.risk_level === "high") { out.refused.push({ id: it.id, message: "High-risk items are approved one at a time." }); continue; }
    const r = await approve(db, it.id, it.hash, userId);
    if (r.ok) out.approved.push(it.id); else out.refused.push({ id: it.id, message: r.message });
  }
  return out;
}
