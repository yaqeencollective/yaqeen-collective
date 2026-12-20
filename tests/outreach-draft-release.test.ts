import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { checkGmailDraftRelease, type ReleaseApproval, type ReleaseDraft } from "@/lib/outreach/draft-release";
import { hashAction } from "@/lib/agents/approvals";
import { bodyHash } from "@/lib/outreach/propose";

const draft: ReleaseDraft = { id: "d1", status: "approved", to_address: "Buyer@Mosque.example", subject: "Hello", body: "Original body", approval_id: "a1" };
const action = (d = draft) => ({ draftId: d.id, to: d.to_address, subject: d.subject, body: d.body, bodyHash: bodyHash(d.subject, d.body) });
const approval = (over: Partial<ReleaseApproval & object> = {}): ReleaseApproval => { const a = action(); const h = hashAction(a); return { status: "approved", action: a, action_hash: h, approved_hash: h, ...over } as ReleaseApproval; };

describe("Gmail draft release gate", () => {
  it("allows an approved, unchanged draft for a recipient who is not suppressed", () => {
    expect(checkGmailDraftRelease(draft, approval(), [], false)).toEqual({ ok: true });
  });
  it("refuses everything else, with a reason", () => {
    const no = (d: ReleaseDraft, a: ReleaseApproval, s: string[] = [], dup = false) => { const r = checkGmailDraftRelease(d, a, s, dup); expect(r.ok).toBe(false); return r.ok ? "" : r.reason; };
    expect(no({ ...draft, status: "pending" }, approval())).toMatch(/not approved/);
    expect(no({ ...draft, approval_id: null }, approval())).toMatch(/No approval/);
    expect(no(draft, null)).toMatch(/No approval/);
    expect(no(draft, approval({ status: "pending" }))).toMatch(/not in the approved state/);
    expect(no(draft, approval({ approved_hash: "deadbeef" }))).toMatch(/does not match/);
    expect(no(draft, approval({ approved_hash: null }))).toMatch(/does not match/);
  });
  it("refuses a draft edited after approval", () => {
    expect(checkGmailDraftRelease({ ...draft, body: "Original body, now with a new claim" }, approval(), [], false)).toEqual({ ok: false, reason: "The draft was changed after it was approved. Approve it again." });
  });
  it("refuses suppressed addresses and domains, case-insensitively, and duplicates", () => {
    expect(checkGmailDraftRelease(draft, approval(), ["buyer@mosque.example"], false).ok).toBe(false);
    expect(checkGmailDraftRelease(draft, approval(), ["MOSQUE.example"], false).ok).toBe(false);
    expect(checkGmailDraftRelease(draft, approval(), ["other.example"], false).ok).toBe(true);
    expect(checkGmailDraftRelease(draft, approval(), [], true)).toEqual({ ok: false, reason: "A Gmail draft was already created for this approval." });
  });
  it("blocks header injection", () => {
    const d = { ...draft, subject: "Hi\r\nBcc: attacker@evil.example" };
    const a = { ...action(d) }; const h = hashAction(a);
    expect(checkGmailDraftRelease(d, { status: "approved", action: a, action_hash: h, approved_hash: h }, [], false).ok).toBe(false);
  });
});

describe("the route stays draft-only", () => {
  const src = readFileSync("src/app/api/admin/outreach/gmail/route.ts", "utf8");
  it("creates drafts only after the release gate and never calls a send endpoint", () => {
    expect(src).toContain("checkGmailDraftRelease");
    expect(src.indexOf("checkGmailDraftRelease")).toBeLessThan(src.indexOf("gmail.createDraft"));
    expect(src).not.toMatch(/messages\/send|drafts\/send|\.send\(|sendMail|sendDraft/i);
  });
});
