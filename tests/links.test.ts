import { describe, expect, it } from "vitest";
import { DEFAULT_LINKS, destination, linkOut, parseLinks, safeHref, trafficSource } from "../src/lib/links";

describe("link-in-bio settings", () => {
  it("starts with the three launch links, the giveaway featured", () => {
    expect(DEFAULT_LINKS.links.map((l) => l.id)).toEqual(["giveaway", "community", "winter"]); expect(DEFAULT_LINKS.links.filter((l) => l.featured).map((l) => l.id)).toEqual(["giveaway"]);
    expect(DEFAULT_LINKS.links[0]).toMatchObject({ label: "WhatsApp & Giveaway", sub: "100 followers. Two winners.", href: "/giveaway/community-draw-1" });
    expect(DEFAULT_LINKS.links[2].href).toBe("/winter-drop"); expect(parseLinks(null)).toEqual(DEFAULT_LINKS); expect(parseLinks({})).toEqual(DEFAULT_LINKS);
  });
  it("accepts only this site's paths or https links", () => {
    for (const ok of ["/shop", "/winter-drop?x=1", "/giveaway/community-draw-1#top", "https://www.instagram.com/yaqeencollective"]) expect(safeHref(ok), ok).toBe(ok.startsWith("http") ? new URL(ok).toString() : ok);
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.example", "http://evil.example", "https://u:p@evil.example", "shop", "", "/ spaced", "https://nodot", 5]) expect(safeHref(bad), String(bad)).toBeNull();
  });
  it("keeps order, drops invalid or duplicate rows, limits text, and allows one featured link only", () => {
    const c = parseLinks({ links: [
      { id: "aa", label: "  A  ", sub: "x".repeat(200), href: "/shop", featured: true }, { id: "bb", label: "B", href: "/community", featured: true }, { id: "aa", label: "dup", href: "/shop" },
      { id: "cc", label: "C", href: "javascript:1" }, { id: "BAD ID", label: "D", href: "/x" }, { id: "ee", label: "", href: "/x" }, { id: "ff", label: "F", href: "https://example.com/p", hidden: true },
    ] });
    expect(c.links.map((l) => l.id)).toEqual(["aa", "bb", "ff"]); expect(c.links[0].label).toBe("A"); expect(c.links[0].sub.length).toBe(70); expect(c.links.map((l) => l.featured)).toEqual([true, false, false]); expect(c.links[2].hidden).toBe(true);
    expect(parseLinks({ links: Array.from({ length: 30 }, (_, i) => ({ id: `l${i}`, label: "L", href: "/x" })) }).links).toHaveLength(12);
  });
});
describe("traffic sources and tracked taps", () => {
  it("reads utm_source, source or ref, cleaned, else direct", () => {
    expect(trafficSource({ utm_source: "Instagram" })).toBe("instagram"); expect(trafficSource({ source: "tiktok" })).toBe("tiktok"); expect(trafficSource({ ref: ["bio!"] })).toBe("bio"); expect(trafficSource({})).toBe("direct"); expect(trafficSource({ utm_source: "<script>" })).toBe("script");
    expect(trafficSource({ utm_source: "x".repeat(80) }).length).toBe(30);
  });
  it("sends every tap through the counter and keeps the source on the way to this site's pages", () => {
    expect(linkOut("giveaway", "tiktok")).toBe("/go/l/giveaway?source=tiktok");
    expect(destination("/winter-drop", "instagram")).toBe("/winter-drop?source=instagram"); expect(destination("/community?source=bio", "instagram")).toBe("/community?source=bio"); expect(destination("/giveaway/community-draw-1#x", "tiktok")).toBe("/giveaway/community-draw-1?source=tiktok#x");
    expect(destination("https://example.com/a", "tiktok")).toBe("https://example.com/a");
  });
});
