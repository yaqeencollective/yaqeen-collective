// Turns a composed draft into a hash-bound approval item, after the deterministic gate. Nothing here sends or writes to Gmail.
import { createHash } from "node:crypto";
import { propose, type Proposal } from "../agents/approvals";
import type { AdminDb } from "../admin-route";
import { gate, type Ctx, type Draft } from "./gate";

export const bodyHash = (subject: string, body: string) => createHash("sha256").update(`${subject}\n${body}`).digest("hex");
export async function submitDraft(db: AdminDb, d: Draft, ctx: Ctx, meta: { framework: string; organisationId: string | null; evidence: unknown; campaign?: string; supplierId?: string }) {
  const g = gate(d, ctx);
  const hash = bodyHash(d.subject, d.body);
  const row = { lane: d.lane, organisation_id: meta.organisationId ?? null, supplier_id: meta.supplierId ?? null, to_address: d.to.toLowerCase(), subject: d.subject, body: d.body, framework: meta.framework, claims: d.claims, gate_blockers: g.blockers, gate_holds: g.holds, body_hash: hash, status: g.ok ? "pending" : "rejected" };
  const { data, error } = await db.from("crm_drafts").insert(row).select("id").single(); if (error) throw new Error(error.message);
  if (!g.ok) return { ok: false as const, draftId: data.id as string, blockers: g.blockers };
  const p: Proposal = { agentKey: d.lane === "sales" ? "wholesale" : "supplier", kind: d.lane === "sales" ? "wholesale_outreach" : "email_draft", title: `${d.lane === "sales" ? "Outreach" : "Supplier enquiry"}: ${d.recipientOrg}`.slice(0, 160),
    actionType: "gmail_draft", action: { draftId: data.id, to: d.to, subject: d.subject, body: d.body, bodyHash: hash }, reason: `Framework ${meta.framework}`, evidence: { claims: d.claims, holds: g.holds, source: meta.evidence }, riskLevel: g.holds.length ? "high" : "normal" };
  const a = await propose(db, p); await db.from("crm_drafts").update({ approval_id: a.id }).eq("id", data.id);
  return { ok: true as const, draftId: data.id as string, approvalId: a.id, holds: g.holds };
}
