import { describe, it, expect } from "vitest";
import { buildManifest } from "@/lib/content-queue";

/** Founder rule (31 Dec 2026): a WhatsApp post is ONE poster and a short caption. Several images look unprofessional in the Channel. */
describe("WhatsApp format", () => {
  const wa = buildManifest().filter((i) => i.platform === "whatsapp" && i.defaultStatus !== "skipped" && i.date >= "2026-12-31");
  it("has at most one poster per post", () => {
    expect(wa.filter((i) => i.assets.length > 1).map((i) => i.id)).toEqual([]);
  });
  it("keeps daily reminders and giveaway posts short", () => {
    const body = (c: string) => c.split("\n\nSource")[0].length;
    const long = wa.filter((i) => (i.kind === "Daily reminder" || i.id.startsWith("draw-wa") || i.id.startsWith("join-wa")) && body(i.caption) > 450);
    expect(long.map((i) => `${i.id} ${body(i.caption)}`)).toEqual([]);
  });
  it("never uses the green tick in captions", () => {
    expect(wa.filter((i) => i.caption.includes("✅")).map((i) => i.id)).toEqual([]);
  });
});
