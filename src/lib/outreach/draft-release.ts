// The only gate between an approved draft and a Gmail DRAFT. Pure and unit-tested. Nothing here (or anywhere) sends mail.
import { hashAction } from "../agents/approvals";
import { bodyHash } from "./propose";

export type ReleaseDraft = { id: string; status: string; to_address: string; subject: string; body: string; approval_id: string | null };
export type ReleaseApproval = { status: string; action: unknown; action_hash: string | null; approved_hash: string | null } | null;
export type Release = { ok: true } | { ok: false; reason: string };

/**
 * A Gmail draft may be created only when ALL of these hold: the draft is approved, the approval record is approved and its approved hash equals
 * the hash of the stored action, that action's body hash equals the draft as it is NOW (so an edit after approval is refused), the recipient is
 * not suppressed (address or domain), no Gmail draft was already created for this approval, and the headers contain no line breaks.
 */
export function checkGmailDraftRelease(d: ReleaseDraft, a: ReleaseApproval, suppressed: readonly string[], alreadyCreated: boolean): Release {
  if (d.status !== "approved") return { ok: false, reason: "The draft is not approved." };
  if (!d.approval_id || !a) return { ok: false, reason: "No approval record for this draft." };
  if (a.status !== "approved") return { ok: false, reason: "The approval is not in the approved state." };
  if (!a.approved_hash || a.approved_hash !== hashAction(a.action)) return { ok: false, reason: "The approved version does not match the stored proposal." };
  const bh = (a.action as { bodyHash?: unknown } | null)?.bodyHash;
  if (typeof bh !== "string" || bh !== bodyHash(d.subject, d.body)) return { ok: false, reason: "The draft was changed after it was approved. Approve it again." };
  const to = d.to_address.trim().toLowerCase();
  if (/[\r\n]/.test(to + d.subject)) return { ok: false, reason: "Invalid characters in the address or subject." };
  const domain = to.split("@")[1] ?? "";
  if (suppressed.some((s) => { const v = s.trim().toLowerCase(); return v === to || (domain && v === domain); })) return { ok: false, reason: "The recipient is on the do-not-contact list." };
  if (alreadyCreated) return { ok: false, reason: "A Gmail draft was already created for this approval." };
  return { ok: true };
}
