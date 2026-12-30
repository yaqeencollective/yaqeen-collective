import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildManifest, dailyBriefing, ukDate, withStatus } from "@/lib/content-queue";

const items = buildManifest();
describe("content delivery queue", () => {
  it("has unique ids and every asset file exists on disk", () => {
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    for (const i of items) for (const a of i.assets) expect(existsSync(join(process.cwd(), "public", a.src)), `${i.id}: ${a.src}`).toBe(true);
  });
  it("every Instagram item carries the design-visualisation disclosure or a sticker instruction", () => {
    for (const i of items.filter((x) => x.platform === "instagram" && x.id.startsWith("winter-"))) expect(/design visualisations/.test(i.caption) || /Link sticker/.test(i.caption)).toBe(true);
  });
  it("sends nothing when nothing is due, and consolidates platforms into one subject", () => {
    const now = new Date("2026-12-30T07:00:00Z");
    const rows = items.filter((x) => x.date === "2026-12-30" && x.platform === "instagram").map((x) => ({ item_id: x.id, status: "ready" as const, published_url: null }));
    const v = withStatus(items, rows, now);
    const b = dailyBriefing(v, 0)!;
    expect(b.post.every((p) => p.date === "2026-12-30")).toBe(true);
    expect(b.subject).toMatch(/^Post these today — Instagram/);
    expect(dailyBriefing(withStatus(items, [], new Date("2027-06-01T07:00:00Z")).map((x) => ({ ...x, overdue: false })), 0)).toBeNull();
  });
  it("published items drop out of the briefing; draft items ask for approval", () => {
    const now = new Date("2026-12-30T07:00:00Z");
    const rows = items.filter((i) => i.date === "2026-12-30" && i.platform === "instagram").map((i) => ({ item_id: i.id, status: "published" as const, published_url: null }));
    const b = dailyBriefing(withStatus(items, rows, now), 0);
    expect(b?.post ?? []).toHaveLength(0); expect(b?.subject).toMatch(/awaiting approval/);   // the WhatsApp welcome draft awaits approval
  });
  it("uses the UK date", () => { expect(ukDate(new Date("2026-12-30T23:30:00Z"))).toBe("2026-12-30"); expect(ukDate(new Date("2026-06-30T23:30:00Z"))).toBe("2026-07-01"); });
});

describe("community growth set", () => {
  it("is all draft, every asset exists, and any religious reference is verified with a source", async () => {
    const fs = await import("node:fs");
    const items = buildManifest().filter((i) => i.id.startsWith("join-"));
    expect(items.length).toBeGreaterThanOrEqual(10);
    for (const i of items) {
      expect(["draft", "skipped"]).toContain(i.defaultStatus);
      if (i.needsReligiousCheck) { expect(i.refs.length).toBeGreaterThan(0); for (const r of i.refs) { expect(r.verified).toBe(true); expect(r.urls.length).toBeGreaterThan(0); } }
      for (const a of i.assets) expect(fs.existsSync(`public${a.src}`)).toBe(true);
      expect(i.caption).not.toMatch(/—|–/);
    }
  });
});

describe("evidence rule", () => {
  it("every post that cites the Qur'an or a hadith carries a verified source with a link for each citation", () => {
    const cite = /Sahih al-Bukhari (\d+)|Qur'an (\d+:\d+)/g;
    for (const i of buildManifest()) {
      const text = `${i.caption} ${i.hook ?? ""}`; const keys = new Set<string>(); let m: RegExpExecArray | null; cite.lastIndex = 0;
      while ((m = cite.exec(text))) keys.add(m[1] ?? m[2]);
      for (const k of keys) {
        const r = i.refs.find((x) => x.ref.includes(k));
        expect(r, `${i.id} cites ${k} without evidence`).toBeTruthy();
        expect(r!.verified, `${i.id} ${k} not verified`).toBe(true); expect(r!.urls.length, `${i.id} ${k} has no link`).toBeGreaterThan(0);
      }
    }
  });
  it("never repeats the same reference across daily reminders", async () => {
    const refs = buildManifest().filter((i) => i.kind === "Daily reminder").map((i) => i.refs[0].ref);
    expect(new Set(refs).size).toBe(refs.length);
  });
});

import { auditManifest } from "@/lib/editorial-audit";
describe("editorial audit", () => {
  it("passes the founder's standards: no failures, and the reminder library avoids the default verses", () => {
    const r = auditManifest(buildManifest());
    expect(r.fails.map((f) => `${f.id}: ${f.text}`)).toEqual([]);
    const daily = buildManifest().filter((i) => i.kind === "Daily reminder").flatMap((i) => i.refs.map((x) => x.ref));
    for (const d of ["Qur'an 94:5", "Qur'an 2:286", "Qur'an 13:28", "Qur'an 2:153", "Qur'an 3:173", "Sahih al-Bukhari 1"]) expect(daily.some((x) => x === d || x.startsWith(d + "-"))).toBe(false);
  });
  it("gives every daily Qur'an reminder its tafsir", () => {
    for (const i of buildManifest().filter((x) => x.kind === "Daily reminder")) for (const r of i.refs) if (/Qur'an/.test(r.ref)) expect(r.tafsir, i.id).toBeTruthy();
  });
});
