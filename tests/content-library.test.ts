import { describe, expect, it } from "vitest";
import { MAX_BYTES, assetCode, libraryCoverage, libraryLine, orientationOf, parseFinish, parsePatch, parseStart, sniffMedia, toLibrary, type AssetRow } from "../src/lib/content-library";
import { CONTENT_PACK_SCHEMA, checkEntry, contentPackPrompt, sanitisePack, type CatalogueItem, type Pack } from "../src/lib/agents/content-pack";
import { validate } from "../src/lib/ai/schema";

const ID = "3f2a9c1e-0000-4000-8000-000000000001";
const bytes = (...b: number[]) => Uint8Array.from([...b, ...Array(64).fill(0)]);
const ftyp = (brand: string) => bytes(0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, ...[...brand].map((c) => c.charCodeAt(0)));
const start = (o: object = {}) => ({ kind: "vertical_video", title: "Thobe walk", mime: "video/mp4", bytes: 4_000_000, rights: "own", ...o });

describe("file checks", () => {
  it("identifies real types from the bytes, not the name", () => {
    expect(sniffMedia(ftyp("isom"))).toBe("video/mp4");
    expect(sniffMedia(ftyp("qt  "))).toBe("video/quicktime");
    expect(sniffMedia(bytes(0x1a, 0x45, 0xdf, 0xa3))).toBe("video/webm");
    expect(sniffMedia(bytes(0xff, 0xd8, 0xff))).toBe("image/jpeg");
    expect(sniffMedia(bytes(0x89, 0x50, 0x4e, 0x47))).toBe("image/png");
    expect(sniffMedia(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50))).toBe("image/webp");
  });
  it("refuses scripts, archives and executables dressed up as media", () => {
    expect(sniffMedia(new TextEncoder().encode("<script>alert(1)</script>"))).toBeNull();
    expect(sniffMedia(bytes(0x50, 0x4b, 0x03, 0x04))).toBeNull();
    expect(sniffMedia(bytes(0x4d, 0x5a))).toBeNull();
  });
  it("classifies orientation", () => {
    expect(orientationOf(1080, 1920)).toBe("vertical"); expect(orientationOf(1920, 1080)).toBe("horizontal"); expect(orientationOf(1080, 1080)).toBe("square"); expect(orientationOf(null, 5)).toBe("unknown");
  });
});

describe("upload validation", () => {
  it("accepts a clean request and normalises links and tags", () => {
    const r = parseStart(start({ products: ["White-Thobe", "white-thobe"], tags: ["Fabric ", "fabric"] }));
    expect(r.ok && r.row.products).toEqual(["white-thobe"]); expect(r.ok && r.row.tags).toEqual(["fabric"]);
  });
  it("rejects wrong kinds, mismatched files, oversize files and bad links", () => {
    expect(parseStart(start({ kind: "bogus" })).ok).toBe(false);
    expect(parseStart(start({ mime: "application/pdf" })).ok).toBe(false);
    expect(parseStart(start({ kind: "product_photo" })).ok).toBe(false);                // photo kind with a video file
    expect(parseStart(start({ mime: "image/png" })).ok).toBe(false);                    // video kind with an image
    expect(parseStart(start({ bytes: MAX_BYTES + 1 })).ok).toBe(false);
    expect(parseStart(start({ bytes: 0 })).ok).toBe(false);
    expect(parseStart(start({ products: ["../etc"] })).ok).toBe(false);
    expect(parseStart(start({ title: "" })).ok).toBe(false);
  });
  it("creator content needs a handle", () => {
    expect(parseStart(start({ kind: "creator_content" })).ok).toBe(false);
    expect(parseStart(start({ kind: "creator_content", creatorHandle: "@maker" })).ok).toBe(true);
  });
  it("finish accepts only measured numbers in range", () => {
    const r = parseFinish({ id: ID, width: 1080, height: 1920, durationSeconds: 18.4 });
    expect(r.ok && r.row.height).toBe(1920);
    const junk = parseFinish({ id: ID, width: -4, height: "x", durationSeconds: 99999 });
    expect(junk.ok && [junk.row.width, junk.row.height, junk.row.durationSeconds]).toEqual([null, null, null]);
    expect(parseFinish({ id: "nope" }).ok).toBe(false);
  });
});

describe("approval rules", () => {
  const cur = (o: object = {}) => ({ kind: "vertical_video" as const, rights: "unreviewed" as const, creator_handle: null, status: "pending", ...o });
  it("cannot approve without a rights decision", () => {
    expect(parsePatch({ id: ID, status: "approved" }, cur()).ok).toBe(false);
    expect(parsePatch({ id: ID, status: "approved", rights: "own" }, cur()).ok).toBe(true);
  });
  it("creator content needs creator permission and a handle", () => {
    const c = cur({ kind: "creator_content", rights: "licensed" });
    expect(parsePatch({ id: ID, status: "approved" }, c).ok).toBe(false);
    expect(parsePatch({ id: ID, status: "approved", rights: "creator_permission" }, c).ok).toBe(false);
    expect(parsePatch({ id: ID, status: "approved", rights: "creator_permission", creatorHandle: "@maker" }, c).ok).toBe(true);
  });
  it("unfinished or rejected uploads cannot be edited into approval", () => {
    expect(parsePatch({ id: ID, status: "approved", rights: "own" }, cur({ status: "uploading" })).ok).toBe(false);
    expect(parsePatch({ id: ID, title: "x2" }, cur({ status: "rejected" })).ok).toBe(false);
  });
  it("pausing or retiring clears the approval stamp, and nothing can set approval fields directly", () => {
    const r = parsePatch({ id: ID, status: "retired", approved_by: "x", approved_at: "2020-01-01" }, cur({ status: "approved", rights: "own" }));
    expect(r.ok && r.row.patch.approved_at).toBeNull(); expect(r.ok && "approved_by" in r.row.patch).toBe(false);
  });
  it("only accepts known statuses, and an empty change is an error", () => {
    expect(parsePatch({ id: ID, status: "uploading" }).ok).toBe(false); expect(parsePatch({ id: ID }).ok).toBe(false);
  });
});

const row = (o: Partial<AssetRow> = {}): AssetRow => ({ id: ID, kind: "vertical_video", title: "Thobe walk", width: 1080, height: 1920, duration_seconds: "18.0", product_handles: ["white-thobe"], tags: ["walk"], status: "approved", rights: "own", creator_handle: null, ...o });

describe("what the agent may see", () => {
  it("offers only approved, cleared assets, with no file, path or link", () => {
    const lib = toLibrary([row(), row({ id: "aaaa0000-0000-4000-8000-000000000002", status: "pending" }), row({ id: "bbbb0000-0000-4000-8000-000000000003", rights: "unreviewed" }), row({ id: "cccc0000-0000-4000-8000-000000000004", status: "retired" }), row({ id: "dddd0000-0000-4000-8000-000000000005", kind: "creator_content", rights: "licensed", creator_handle: "@m" })]);
    expect(lib.map((a) => a.code)).toEqual([assetCode(ID)]);
    expect(JSON.stringify(lib)).not.toMatch(/storage|http|path|signed/i);
    expect(libraryLine(lib[0])).toBe("- id: lib:3f2a9c1e | Vertical product video | vertical | 18s | products: white-thobe | tags: walk | Thobe walk");
  });
  it("skips a duplicate code instead of confusing two assets", () => {
    expect(toLibrary([row(), row({ id: ID.replace(/.$/, "2") })])).toHaveLength(1);
  });
  it("reports coverage honestly, including the missing vertical footage", () => {
    expect(libraryCoverage([])).toMatchObject({ total: 0, verticalVideos: 0 });
    const c = libraryCoverage(toLibrary([row(), row({ id: "aaaa0000-0000-4000-8000-000000000002", kind: "product_photo", width: 1200, height: 1500 }), row({ id: "bbbb0000-0000-4000-8000-000000000003", width: 1920, height: 1080 })]));
    expect(c).toMatchObject({ total: 3, verticalVideos: 1, otherVideos: 1, photos: 1, productsCovered: 1 });
  });
});

const item = (o: Partial<CatalogueItem> = {}): CatalogueItem => ({ handle: "white-thobe", title: "White thobe", subtitle: "Ad-Daffa", type: "Thobe", summary: "A breathable cotton blend thobe.", specs: null, highlights: null, status: "purchasable", images: 2, ...o });
const cat = [item(), item({ handle: "kufi", title: "Masri kufi", status: "showcase", images: 1 })];
const lib = toLibrary([row(), row({ id: "aaaa0000-0000-4000-8000-000000000002", kind: "product_photo", width: 1200, height: 1500, product_handles: ["white-thobe"] }), row({ id: "bbbb0000-0000-4000-8000-000000000003", product_handles: ["kufi"], title: "Kufi detail" }), row({ id: "eeee0000-0000-4000-8000-000000000006", product_handles: [], kind: "lifestyle_video", title: "Walk to the masjid" })]);
const v = lib.find((a) => a.title === "Thobe walk")!.code, ph = lib.find((a) => a.kind === "product_photo")!.code, kv = lib.find((a) => a.title === "Kufi detail")!.code, wide = lib.find((a) => a.title === "Walk to the masjid")!.code;
const cta = { type: "explore", text: "See the details" };
const vid = (o: object = {}) => ({ title: "One thobe, three moments", product_handle: "white-thobe", hook: "Watch it move", beats: ["Fold", "Wear", "Walk"], on_screen_text: ["Designed with intention"], footage_needed: "None", audience: "New customers", objective: "acquire", assets: [`lib:${v}`], cta, ...o });
const crs = (o: object = {}) => ({ title: "How to choose a thobe", product_handle: "white-thobe", hook: "Three things to look for", slides: Array.from({ length: 4 }, (_, i) => ({ headline: `Point ${["one", "two", "three", "four"][i]}`, body: "Look at the cut and the weight." })), audience: "New customers", objective: "educate", assets: [`lib:${ph}`], cta, ...o });
const dayE = (o: object = {}) => ({ day: "mon", channel: "instagram", format: "reel", product_handle: "white-thobe", hook: "Quiet confidence starts here", caption: "A white thobe cut for the masjid and everyday wear.", audience: "Men", objective: "brand", assets: [`lib:${v}`], cta, ...o });

describe("content pack with the library", () => {
  it("lists the library to the agent as untrusted data, and says so when it is empty", () => {
    const p = contentPackPrompt(cat, lib);
    expect(p.untrusted.map((u) => u.label)).toEqual(["catalogue", "content library"]);
    expect(p.untrusted[1].text).toContain(`lib:${v}`);
    expect(contentPackPrompt(cat).untrusted[1].text).toMatch(/library is empty/);
  });
  it("accepts a real library asset linked to the same product", () => {
    expect(checkEntry(vid() as never, cat, "", lib, "video")).toEqual([]);
    expect(checkEntry(crs() as never, cat, "", lib, "carousel")).toEqual([]);
  });
  it("rejects an asset id that is not in the library, and one that belongs to another product", () => {
    expect(checkEntry(vid({ assets: ["lib:deadbeef"] }) as never, cat, "", lib, "video").join()).toMatch(/unknown asset/);
    expect(checkEntry(vid({ assets: [`lib:${kv}`] }) as never, cat, "", lib, "video").join()).toMatch(/different product/);
    expect(checkEntry(vid({ assets: [`lib:${v}`] }) as never, cat, "", [], "video").join()).toMatch(/unknown asset/);   // not offered: never trusted
  });
  it("lets brand-wide footage serve any product, but keeps video out of still formats", () => {
    expect(checkEntry(vid({ product_handle: "kufi", assets: [`lib:${wide}`] }) as never, cat, "", lib, "video")).toEqual([]);
    expect(checkEntry(crs({ assets: [`lib:${v}`] }) as never, cat, "", lib, "carousel").join()).toMatch(/still format/);
    expect(checkEntry(dayE({ format: "photo" }) as never, cat, "", lib, "day").join()).toMatch(/still format/);
    expect(checkEntry(dayE({ format: "reel" }) as never, cat, "", lib, "day")).toEqual([]);
  });
  it("holds the footage note to style, price and availability rules but allows durations", () => {
    expect(checkEntry(vid({ footage_needed: "Film a 20 second close-up in daylight" }) as never, cat, "", lib, "video")).toEqual([]);
    expect(checkEntry(vid({ footage_needed: "Show it in stock now!" }) as never, cat, "", lib, "video")).not.toEqual([]);
    expect(checkEntry(vid({ footage_needed: "A shot with the price tag, £24" }) as never, cat, "", lib, "video")).not.toEqual([]);
  });
  it("the reply schema requires footage_needed on every video", () => {
    const ok = { days: [dayE({ audience: "Men who dress modestly" })], videos: [vid()], carousels: [crs()], education: [{ product_handle: "white-thobe", point: "The fabric is a cotton blend." }] };
    expect(validate(CONTENT_PACK_SCHEMA, ok)).toEqual([]);
    const { footage_needed: _f, ...noNote } = vid() as Record<string, unknown>; void _f;
    expect(validate(CONTENT_PACK_SCHEMA, { ...ok, videos: [noNote] }).join()).toMatch(/footage_needed/);
  });
  it("sanitises a whole pack against the library, dropping only the bad entries", () => {
    const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => dayE({ day: d }));
    const raw: Pack = { days, videos: [vid(), vid({ title: "Kufi walk", product_handle: "kufi", assets: [`lib:${v}`] }), vid({ title: "Second thobe", assets: [`lib:${wide}`] })], carousels: [crs(), crs({ title: "Another guide", assets: [`lib:${v}`] }), crs({ title: "Third guide" })], education: [{ product_handle: "white-thobe", point: "The fabric is a cotton blend." }] };
    const s = sanitisePack(raw, cat, lib);
    expect(s.pack.videos).toHaveLength(2); expect(s.pack.carousels).toHaveLength(2); expect(s.ok).toBe(true);
    expect(s.dropped.join()).toMatch(/different product/); expect(s.dropped.join()).toMatch(/still format/);
  });
});

describe("usage permissions (migration 023)", async () => {
  const { usable, clearedUses, toLibrary, parsePatch } = await import("@/lib/content-library");
  const TODAY = "2026-12-12";
  const base = { id: "11111111-aaaa-bbbb-cccc-000000000001", kind: "lifestyle_video", title: "Walk", width: 1080, height: 1920, duration_seconds: 8, product_handles: ["a"], tags: [], status: "approved", creator_handle: null as string | null };
  it("our own footage is cleared for every use", () => {
    expect(clearedUses({ rights: "own", status: "approved" }, TODAY)).toEqual(["repost", "edit", "website", "advertise"]);
  });
  it("third-party media is cleared only for what is recorded as true; not recorded is a no", () => {
    const a = { rights: "licensed", status: "approved", can_repost: true, can_edit: null, can_website: false };
    expect(usable(a, "repost", TODAY)).toEqual({ ok: true });
    expect(usable(a, "edit", TODAY)).toMatchObject({ ok: false, reason: expect.stringMatching(/not recorded/) });
    expect(usable(a, "website", TODAY)).toMatchObject({ ok: false, reason: expect.stringMatching(/Not permitted/) });
    expect(usable(a, "advertise", TODAY)).toMatchObject({ ok: false });
  });
  it("an expired permission blocks every use, even our own recorded expiry", () => {
    expect(usable({ rights: "own", status: "approved", rights_expires_on: "2026-12-01" }, "repost", TODAY)).toMatchObject({ ok: false, reason: expect.stringMatching(/expired/) });
    expect(usable({ rights: "licensed", status: "approved", can_repost: true, rights_expires_on: "2026-12-12" }, "repost", TODAY)).toEqual({ ok: true });
  });
  it("production (the Content Agent library) takes third-party media only with post AND edit permission, unexpired", () => {
    const id = (n: number) => `${n}0000000-0000-4000-8000-000000000000`;
    const rows = [
      { ...base, id: id(1), rights: "own" },
      { ...base, id: id(2), rights: "licensed", can_repost: true, can_edit: true },
      { ...base, id: id(3), rights: "licensed", can_repost: true },                                   // edit not recorded
      { ...base, id: id(4), rights: "licensed" },                                                      // nothing recorded (a pre-023 row)
      { ...base, id: id(5), rights: "licensed", can_repost: true, can_edit: true, rights_expires_on: "2026-01-01" },
    ];
    expect(toLibrary(rows, TODAY).map((x) => x.code)).toEqual(["10000000", "20000000"]);
  });
  it("accepts permission fields on a patch, refuses a bad date or a non-boolean", () => {
    const id = "11111111-aaaa-bbbb-cccc-000000000001";
    expect(parsePatch({ id, canRepost: true, canEdit: null, rightsOwner: "Studio X", restrictions: "No ads", rightsExpiresOn: "2027-06-30" })).toMatchObject({ ok: true, row: { patch: { can_repost: true, can_edit: null, rights_owner: "Studio X", restrictions: "No ads", rights_expires_on: "2027-06-30" } } });
    expect(parsePatch({ id, canRepost: "yes" })).toMatchObject({ ok: false });
    expect(parsePatch({ id, rightsExpiresOn: "June" })).toMatchObject({ ok: false });
  });
});
