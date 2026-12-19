import { describe, expect, it } from "vitest";
import { nextMonday, packToDrafts } from "@/lib/acquisition/pack-items";
import type { CatalogueItem, Pack } from "@/lib/agents/content-pack";

const cat = (handle: string, title: string): CatalogueItem => ({ handle, title, subtitle: null, type: null, summary: null, specs: null, highlights: null, status: "purchasable", images: 3 });
const catalogue = [cat("white-thobe", "White thobe"), cat("black-shemagh", "Black shemagh")];
const cta = { type: "explore", text: "See the details" };
const entry = (o: object = {}) => ({ product_handle: "white-thobe", hook: "A quiet start", audience: "Men dressing for Jumu'ah", objective: "educate", assets: ["site:brand-mark"], cta, ...o });
const pack = (o: Partial<Pack> = {}): Pack => ({
  days: [
    { ...entry({ day: "mon", channel: "instagram", format: "reel", caption: "A quiet white thobe." }) },
    { ...entry({ day: "wed", channel: "tiktok", format: "carousel", caption: "Three things to look for." }) },
    { ...entry({ day: "fri", channel: "instagram", format: "reel", caption: "Wear it twice." }) },
  ],
  videos: [{ ...entry({ title: "One thobe", beats: ["Fold", "Wear"], on_screen_text: ["Designed with intention"], footage_needed: "Vertical close-up of the fabric" }) }],
  carousels: [{ ...entry({ title: "How to choose", slides: [{ headline: "Look closely", body: "Fabric, cut and finish." }, { headline: "Check the cut", body: "It should hang straight." }] }) }],
  education: [], ...o,
});

describe("nextMonday", () => {
  it("is the Monday after the given day, never the same day", () => {
    expect(nextMonday("2026-12-12")).toBe("2026-12-14"); // Saturday
    expect(nextMonday("2026-12-14")).toBe("2026-12-21"); // a Monday moves a full week on
    expect(nextMonday("2026-12-13")).toBe("2026-12-14"); // Sunday
    expect(nextMonday("2026-12-31")).toBe("2027-01-04"); // across the year
  });
});

describe("packToDrafts", () => {
  const rows = packToDrafts(pack(), catalogue, [], "2026-12-12");
  it("turns every day, video and carousel into one unapproved draft sourced from the agent", () => {
    expect(rows).toHaveLength(5);
    expect(rows.every((r) => r.source === "agent" && ["draft", "awaiting_assets"].includes(r.stage))).toBe(true);
  });
  it("dates the days Monday to Sunday of the coming week", () => {
    const days = rows.slice(0, 3).map((r) => r.publish_on);
    expect(days).toEqual(["2026-12-14", "2026-12-16", "2026-12-18"]);
  });
  it("gives a video the date of the first unclaimed reel and waits for footage when some is needed", () => {
    const v = rows.find((r) => r.title.startsWith("Video:"))!;
    expect(v.stage).toBe("awaiting_assets"); expect(v.publish_on).toBe("2026-12-14"); expect(v.missing_footage).toMatch(/close-up/);
    expect(v.shot_list).toEqual(["Fold", "Wear"]);
  });
  it("stores carousel slides as 'headline | body' lines for the studio and takes the first carousel day", () => {
    const c = rows.find((r) => r.title.startsWith("Carousel:"))!;
    expect(c.shot_list).toEqual(["Look closely | Fabric, cut and finish.", "Check the cut | It should hang straight."]);
    expect(c.publish_on).toBe("2026-12-16"); expect(c.platform).toBe("instagram");
  });
  it("drops asset references that are not photo, library or site ids", () => {
    const r = packToDrafts(pack({ days: [entry({ day: "mon", channel: "instagram", format: "reel", caption: "x", assets: ["site:brand-mark", "https://evil.example/x.png", "photo:white-thobe:2"] }) as never] }), catalogue, [], "2026-12-12");
    expect(r[0].asset_ids).toEqual(["site:brand-mark", "photo:white-thobe:2"]);
  });
  it("is deterministic, so a repeated pack produces the same titles and dates to dedupe against", () => {
    const again = packToDrafts(pack(), catalogue, [], "2026-12-12");
    expect(again.map((r) => `${r.title}|${r.publish_on}`)).toEqual(rows.map((r) => `${r.title}|${r.publish_on}`));
  });
});
