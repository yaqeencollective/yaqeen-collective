import { describe, expect, it } from "vitest";
import { COMMUNITY_DRAW_RECORD, COMMUNITY_DRAW_RULE, baseStatus, closeLine, closeSummary, communityLookup, confirmBlockers, drawTwo, eligibleForDraw, entriesOpen, findDuplicate, normaliseEmail, normaliseHandle, parseDm, replyFor, resolveClose } from "../src/lib/community-draw";
import { approvalBlockers } from "../src/lib/community";

describe("normalisation", () => {
  it("normalises emails: case, spaces, +tags, Gmail dots and googlemail", () => {
    expect(normaliseEmail("  Aisha.Khan+Yaqeen@Gmail.com ")).toBe("aishakhan@gmail.com");
    expect(normaliseEmail("aishakhan@googlemail.com")).toBe("aishakhan@gmail.com");
    expect(normaliseEmail("A.B+x@Example.co.uk")).toBe("a.b@example.co.uk");   // dots matter outside Gmail
    for (const bad of ["", "nope", "a@b", "a b@c.com", "+x@c.com", null, 4]) expect(normaliseEmail(bad)).toBeNull();
  });
  it("normalises Instagram usernames and rejects invalid ones", () => {
    expect(normaliseHandle("@Yaqeen.Collective")).toBe("yaqeen.collective");
    expect(normaliseHandle("https://www.instagram.com/Some_User/?hl=en")).toBe("some_user");
    for (const bad of ["", "a b", "x".repeat(31), "..", "@", ".lead", "trail.", "bad!", null]) expect(normaliseHandle(bad)).toBeNull();
  });
});
describe("community list lookup (information only)", () => {
  const subs = [{ email: "aisha.k@gmail.com", status: "subscribed" }, { email: "omar@example.com", status: "bounced" }, { email: "Zayd@Example.com", status: "pending" }, { email: "zayd@example.com", status: "unsubscribed" }, { email: "nour@example.com", status: "unsubscribed" }];
  it("matches by normalised email and reports whether the address is confirmed", () => {
    expect(communityLookup("aishakhan@gmail.com", subs)).toEqual({ onList: false, status: null }); expect(communityLookup("aishak@gmail.com", subs)).toEqual({ onList: true, status: "subscribed" });
    expect(communityLookup("zayd@example.com", subs)).toEqual({ onList: true, status: "pending" });   // the strongest record wins
    expect(communityLookup("omar@example.com", subs)).toEqual({ onList: false, status: "bounced" }); expect(communityLookup("nour@example.com", subs)).toEqual({ onList: true, status: "unsubscribed" });
    expect(communityLookup("nobody@example.com", subs)).toEqual({ onList: false, status: null }); expect(communityLookup(null, subs)).toEqual({ onList: false, status: null });
  });
});
describe("statuses and duplicates", () => {
  it("incomplete entries are missing information, complete ones pending", () => {
    expect(baseStatus({ emailKey: "a@b.co", igKey: null })).toBe("missing_info"); expect(baseStatus({ emailKey: null, igKey: "x" })).toBe("missing_info"); expect(baseStatus({ emailKey: "a@b.co", igKey: "x" })).toBe("pending");
  });
  const ex = [{ id: "1", reference: "YQ-AAA", email_key: "a@b.co", ig_key: "ann", draw_status: "pending" }, { id: "2", reference: "YQ-BBB", email_key: "dup@b.co", ig_key: "bob", draw_status: "duplicate" }];
  it("finds a duplicate by either key and says which, never against a duplicate row or itself", () => {
    expect(findDuplicate({ emailKey: "a@b.co", igKey: "zed" }, ex)).toMatchObject({ reference: "YQ-AAA", reason: "email" }); expect(findDuplicate({ emailKey: "z@b.co", igKey: "ann" }, ex)).toMatchObject({ reference: "YQ-AAA", reason: "username" }); expect(findDuplicate({ emailKey: "a@b.co", igKey: "ann" }, ex)?.reason).toBe("both");
    expect(findDuplicate({ emailKey: "dup@b.co", igKey: "bob" }, ex)).toBeNull(); expect(findDuplicate({ emailKey: "a@b.co", igKey: "ann" }, ex, "1")).toBeNull();
    expect(findDuplicate({ emailKey: null, igKey: null }, ex)).toBeNull();
  });
  it("needs only both details and the WhatsApp check: being on the email list is NOT required", () => {
    const ok = { emailKey: "a@b.co", igKey: "ann", whatsappVerified: true }; expect(confirmBlockers(ok)).toEqual([]); expect(confirmBlockers({ ...ok, communityMatch: false })).toEqual([]);
    expect(confirmBlockers({ ...ok, whatsappVerified: false })).toHaveLength(1);
    expect(confirmBlockers({ ...ok, igKey: null })).toHaveLength(1); expect(confirmBlockers({ emailKey: null, igKey: null, whatsappVerified: false }).length).toBe(3);
  });
});
describe("conditional closing date", () => {
  const R = COMMUNITY_DRAW_RULE; const before = new Date("2027-01-10T12:00:00Z"), after = new Date("2027-01-18T09:00:00Z");
  it("is 17 January 21:00 UK if 100 followers were reached by then", () => {
    const r = resolveClose(R, [{ followers: 100, as_at: "2027-01-16T10:00:00Z" }], after); expect(r).toMatchObject({ closesAt: "2027-01-17T21:00:00.000Z".replace(".000", ""), state: "condition_met", reached: true });
    expect(resolveClose(R, [{ followers: 130, as_at: "2027-01-17T20:59:00Z" }], after).state).toBe("condition_met");
  });
  it("is provisional before the first date, and 24 January 21:00 UK if the count was short", () => {
    expect(resolveClose(R, [{ followers: 60, as_at: "2027-01-09T10:00:00Z" }], before)).toMatchObject({ state: "awaiting", closesAt: R.primaryClose });
    expect(resolveClose(R, [{ followers: 96, as_at: "2027-01-17T20:00:00Z" }], after)).toMatchObject({ state: "extended", closesAt: R.fallbackClose, reached: false });
  });
  it("a count reached only after the first deadline does not bring the date back", () => {
    expect(resolveClose(R, [{ followers: 96, as_at: "2027-01-17T20:00:00Z" }, { followers: 104, as_at: "2027-01-18T08:00:00Z" }], after).closesAt).toBe(R.fallbackClose);
  });
  it("blocks the extension until a count near the deadline is recorded", () => {
    expect(resolveClose(R, [], after).state).toBe("awaiting_count"); expect(resolveClose(R, [{ followers: 20, as_at: "2027-01-02T10:00:00Z" }], after).state).toBe("awaiting_count");
  });
  it("explains itself and knows when entries are open", () => {
    expect(closeSummary(resolveClose(R, [], before), R)).toMatch(/17 January[\s\S]*24 January/); expect(entriesOpen(R.fallbackClose, new Date("2027-01-24T20:59:00Z"))).toBe(true); expect(entriesOpen(R.fallbackClose, new Date("2027-01-24T21:00:00Z"))).toBe(false);
  });
});
describe("the two-prize draw", () => {
  const mk = (i: number, over: Record<string, unknown> = {}) => ({ id: `e${i}`, draw_status: "confirmed", email_key: `p${i}@x.co`, ig_key: `p${i}`, whatsapp_verified: true, ...over });
  it("only confirmed, complete, verified entries are eligible (the email list does not matter)", () => {
    const all = [mk(1), mk(2, { draw_status: "pending" }), mk(3, { whatsapp_verified: false }), mk(4, { community_match: false }), mk(5, { draw_status: "duplicate" }), mk(6, { email_key: null }), mk(7, { draw_status: "missing_info" }), mk(8)];
    expect(eligibleForDraw(all).map((e) => e.id)).toEqual(["e1", "e4", "e8"]);
  });
  it("needs two entrants, and picks two distinct people: shemagh first, kufi second", () => {
    expect(drawTwo([mk(1)])).toBeNull();
    for (let n = 0; n < 200; n++) { const r = drawTwo([mk(1), mk(2), mk(3), mk(4)])!; expect(r.winners[0].prize.key).toBe("shemagh"); expect(r.winners[1].prize.key).toBe("kufi"); expect(r.winners[0].entry.id).not.toBe(r.winners[1].entry.id); expect(r.eligible).toBe(4); }
  });
  it("is uniform over the eligible entries and reproducible with a fixed generator", () => {
    const seen = new Set<string>(); for (let n = 0; n < 400; n++) seen.add(drawTwo([mk(1), mk(2), mk(3)])!.winners[0].entry.id); expect(seen.size).toBe(3);
    const fixed = (n: number) => n - 1; const r = drawTwo([mk(1), mk(2), mk(3)], fixed)!; expect(r.winners.map((w) => w.entry.id)).toEqual(["e3", "e2"]);
  });
  it("two eligible entrants always win one prize each", () => { const r = drawTwo([mk(1), mk(2)])!; expect(new Set(r.winners.map((w) => w.entry.id)).size).toBe(2); });
});
describe("the Community Draw record", () => {
  it("is admin-entry, two prizes, the conditional rule, and ready to approve once the prizes are confirmed", () => {
    expect(COMMUNITY_DRAW_RECORD.entry_mode).toBe("admin"); expect(COMMUNITY_DRAW_RECORD.prizes.map((p) => p.key)).toEqual(["shemagh", "kufi"]);
    expect(COMMUNITY_DRAW_RULE).toEqual({ threshold: 100, primaryClose: "2027-01-17T21:00:00Z", fallbackClose: "2027-01-24T21:00:00Z" });
    expect(approvalBlockers({ ...COMMUNITY_DRAW_RECORD, prize_confirmed: false })).toEqual(["Confirm the prize is available."]);
    expect(approvalBlockers({ ...COMMUNITY_DRAW_RECORD, prize_confirmed: true })).toEqual([]);
    expect(COMMUNITY_DRAW_RECORD.terms).toMatch(/Joining the Yaqeen email community is optional and is never needed to enter/); expect(COMMUNITY_DRAW_RECORD.terms).not.toMatch(/must match our community list/);
    expect(COMMUNITY_DRAW_RECORD.terms).toMatch(/17 January 2027 at 21:00 UK time if the Yaqeen WhatsApp Channel has reached 100 followers/); expect(COMMUNITY_DRAW_RECORD.terms).toMatch(/24 January 2027 at 21:00/);
  });
});

describe("pasting a DM and replying", () => {
  it("picks the email and the username out of pasted text, whatever the capitals", () => {
    expect(parseDm("COMMUNITY SHERZADSAHEBZADA09@GMAIL.COM")).toEqual({ email: "SHERZADSAHEBZADA09@GMAIL.COM", handle: "" });
    expect(parseDm("community @Shz_doo aisha+x@Gmail.com")).toEqual({ email: "aisha+x@Gmail.com", handle: "shz_doo" });
    expect(parseDm("https://www.instagram.com/some.user/ me@example.co.uk")).toEqual({ email: "me@example.co.uk", handle: "some.user" });
    expect(parseDm("shzdoo me@example.com")).toEqual({ email: "me@example.com", handle: "shzdoo" }); expect(parseDm("hi salam please enter me")).toEqual({ email: "", handle: "" }); expect(parseDm("")).toEqual({ email: "", handle: "" });
  });
  const e = (o: Record<string, unknown>) => ({ draw_status: "pending", ig_handle: "aisha", email_key: "a@b.co", whatsapp_verified: false, ...o });
  it("has a ready reply for each status, and never makes the email list a condition", () => {
    expect(replyFor(e({}), null).text).toMatch(/follow our WhatsApp Channel and send a screenshot/); expect(replyFor(e({ draw_status: "confirmed" }), "condition_met").text).toMatch(/officially entered.*close Sunday 17 January at 21:00/);
    expect(replyFor(e({ draw_status: "confirmed" }), "extended").text).toMatch(/Sunday 24 January.*final date/); expect(replyFor(e({ draw_status: "duplicate", duplicate_reason: "email" })).text).toMatch(/email address is already on an entry/);
    expect(replyFor(e({ draw_status: "missing_info", email_key: null })).text).toMatch(/email address we can contact you on.*optional and is not needed/); expect(replyFor(e({ draw_status: "missing_info", ig_handle: null })).text).toMatch(/Instagram username/);
    for (const st of ["pending", "confirmed", "duplicate", "missing_info"]) expect(replyFor(e({ draw_status: st })).text).not.toMatch(/must join|need to join|required to join/i);
    expect(closeLine(null)).toMatch(/if the Channel has reached 100 followers by then, otherwise.*24 January/);
  });
});
