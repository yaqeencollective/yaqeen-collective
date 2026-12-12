/**
 * Content library: the founder's own genuine footage and photographs, with rights and product links. Pure (no I/O) so the
 * rules are tested. What the Content agent may see of an asset is decided here: a short code, the kind, orientation, length,
 * product links, tags and title. Never a file, a path or a link, and only for assets that are approved AND rights-cleared.
 */

export const ASSET_KINDS = ["vertical_video", "lifestyle_video", "packaging_video", "demonstration_video", "product_photo", "lifestyle_photo", "creator_content"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];
export const VIDEO_KINDS: readonly AssetKind[] = ["vertical_video", "lifestyle_video", "packaging_video", "demonstration_video"];
export const PHOTO_KINDS: readonly AssetKind[] = ["product_photo", "lifestyle_photo"];
export const RIGHTS = ["unreviewed", "own", "licensed", "creator_permission"] as const;
export type Rights = (typeof RIGHTS)[number];
export const CLEARED: readonly Rights[] = ["own", "licensed", "creator_permission"];
export const STATUSES = ["uploading", "pending", "approved", "retired", "rejected"] as const;

/** The platform's Free-plan single-file cap. Larger footage is compressed first (docs/CONTENT_LIBRARY.md). */
export const MAX_BYTES = 50 * 1024 * 1024;
export const EXT: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export const KIND_LABEL: Record<AssetKind, string> = {
  vertical_video: "Vertical product video", lifestyle_video: "Lifestyle video", packaging_video: "Packaging video", demonstration_video: "Product demonstration",
  product_photo: "Product photograph", lifestyle_photo: "Lifestyle photograph", creator_content: "Authorised creator content",
};
export const RIGHTS_LABEL: Record<Rights, string> = { unreviewed: "Not reviewed", own: "Our own footage", licensed: "Licensed to us", creator_permission: "Creator permission on record" };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const HANDLE = /^[a-z0-9][a-z0-9-]{0,100}$/;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const list = (v: unknown, max: number, each: number, re?: RegExp): string[] | null => {
  if (v == null) return [];
  if (!Array.isArray(v) || v.length > max) return null;
  const out: string[] = [];
  for (const x of v) {
    const s = typeof x === "string" ? x.trim().toLowerCase().slice(0, each) : "";
    if (!s || (re && !re.test(s))) return null;
    if (!out.includes(s)) out.push(s);
  }
  return out;
};
const dim = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };

export type Orientation = "vertical" | "horizontal" | "square" | "unknown";
export function orientationOf(w: number | null | undefined, h: number | null | undefined): Orientation {
  if (!w || !h) return "unknown";
  const r = w / h;
  return r < 0.9 ? "vertical" : r > 1.1 ? "horizontal" : "square";
}

/** Bytes of the start of a file: the real type, whatever the file is called or says it is. */
export function sniffMedia(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {            // "ftyp": ISO base media (MP4 or QuickTime)
    const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
    return brand === "qt  " ? "video/quicktime" : "video/mp4";
  }
  return null;
}

export const isVideoMime = (m: string | null | undefined) => !!m && m.startsWith("video/");
/** A kind and a file must agree: a "video" kind needs a video, a "photo" kind needs an image. */
export function kindMatchesMime(kind: AssetKind, mime: string): boolean {
  if (kind === "creator_content") return true;
  return VIDEO_KINDS.includes(kind) ? isVideoMime(mime) : !isVideoMime(mime);
}

type Parsed<T> = { ok: true; row: T } | { ok: false; error: string };

export type StartRow = { kind: AssetKind; title: string; description: string | null; products: string[]; tags: string[]; mime: string; bytes: number; rights: Rights; rightsNote: string | null; creatorHandle: string | null };
export function parseStart(b: unknown): Parsed<StartRow> {
  if (!isObj(b)) return { ok: false, error: "Invalid request." };
  const kind = ASSET_KINDS.find((k) => k === b.kind); if (!kind) return { ok: false, error: "Choose what this is." };
  const title = text(b.title, 120); if (!title || title.length < 2) return { ok: false, error: "Give it a short title." };
  const mime = typeof b.mime === "string" && EXT[b.mime] ? b.mime : null; if (!mime) return { ok: false, error: "Upload an MP4, MOV or WebM video, or a JPEG, PNG or WebP image." };
  if (!kindMatchesMime(kind, mime)) return { ok: false, error: VIDEO_KINDS.includes(kind) ? "That type needs a video file." : "That type needs an image file." };
  const bytes = Number(b.bytes); if (!Number.isInteger(bytes) || bytes <= 0) return { ok: false, error: "The file is empty." };
  if (bytes > MAX_BYTES) return { ok: false, error: "Files must be under 50 MB. Compress the video first (see the guide on this page)." };
  const products = list(b.products, 20, 101, HANDLE); if (!products) return { ok: false, error: "Product links are invalid." };
  const tags = list(b.tags, 20, 30); if (!tags) return { ok: false, error: "Tags are invalid." };
  const rights = RIGHTS.find((r) => r === b.rights) ?? "unreviewed";
  const creatorHandle = text(b.creatorHandle, 60);
  if (kind === "creator_content" && !creatorHandle) return { ok: false, error: "Add the creator's handle." };
  return { ok: true, row: { kind, title, description: text(b.description, 500), products, tags, mime, bytes, rights, rightsNote: text(b.rightsNote, 300), creatorHandle } };
}

export type FinishRow = { id: string; width: number | null; height: number | null; durationSeconds: number | null };
export function parseFinish(b: unknown): Parsed<FinishRow> {
  if (!isObj(b) || typeof b.id !== "string" || !UUID.test(b.id)) return { ok: false, error: "Choose an asset." };
  return { ok: true, row: { id: b.id, width: dim(b.width, 1, 20000), height: dim(b.height, 1, 20000), durationSeconds: dim(b.durationSeconds, 0.1, 3600) } };
}

export type PatchRow = { id: string; patch: Record<string, unknown>; approving: boolean };
export function parsePatch(b: unknown, current?: { kind: AssetKind; rights: Rights; creator_handle: string | null; status: string }): Parsed<PatchRow> {
  if (!isObj(b) || typeof b.id !== "string" || !UUID.test(b.id)) return { ok: false, error: "Choose an asset." };
  const patch: Record<string, unknown> = {};
  if (b.title !== undefined) { const t = text(b.title, 120); if (!t || t.length < 2) return { ok: false, error: "Give it a short title." }; patch.title = t; }
  if (b.description !== undefined) patch.description = text(b.description, 500);
  if (b.products !== undefined) { const p = list(b.products, 20, 101, HANDLE); if (!p) return { ok: false, error: "Product links are invalid." }; patch.product_handles = p; }
  if (b.tags !== undefined) { const t = list(b.tags, 20, 30); if (!t) return { ok: false, error: "Tags are invalid." }; patch.tags = t; }
  if (b.rights !== undefined) { const r = RIGHTS.find((x) => x === b.rights); if (!r) return { ok: false, error: "Unknown rights option." }; patch.rights = r; }
  if (b.rightsNote !== undefined) patch.rights_note = text(b.rightsNote, 300);
  if (b.creatorHandle !== undefined) patch.creator_handle = text(b.creatorHandle, 60);
  if (b.rightsOwner !== undefined) patch.rights_owner = text(b.rightsOwner, 120);
  if (b.restrictions !== undefined) patch.restrictions = text(b.restrictions, 500);
  for (const [k, col] of [["canRepost", "can_repost"], ["canEdit", "can_edit"], ["canWebsite", "can_website"], ["canAdvertise", "can_advertise"]] as const) {
    if (b[k] !== undefined) { if (b[k] !== null && typeof b[k] !== "boolean") return { ok: false, error: "A permission is yes, no or not recorded." }; patch[col] = b[k]; }
  }
  if (b.rightsExpiresOn !== undefined) { if (b.rightsExpiresOn !== null && b.rightsExpiresOn !== "" && !(typeof b.rightsExpiresOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.rightsExpiresOn) && !Number.isNaN(Date.parse(b.rightsExpiresOn)))) return { ok: false, error: "Use a date such as 2027-06-30." }; patch.rights_expires_on = b.rightsExpiresOn || null; }
  let approving = false;
  if (b.status !== undefined) {
    const s = (["pending", "approved", "retired"] as const).find((x) => x === b.status);
    if (!s) return { ok: false, error: "Unknown status." };
    patch.status = s; approving = s === "approved";
  }
  if (Object.keys(patch).length === 0) return { ok: false, error: "Nothing to change." };
  if (current) {
    if (["uploading", "rejected"].includes(current.status)) return { ok: false, error: "This upload did not finish. Upload it again." };
    const rights = (patch.rights as Rights | undefined) ?? current.rights;
    const handle = patch.creator_handle !== undefined ? (patch.creator_handle as string | null) : current.creator_handle;
    const status = (patch.status as string | undefined) ?? current.status;
    if (status === "approved") {
      if (!CLEARED.includes(rights)) return { ok: false, error: "Record how we have the right to use this before approving it." };
      if (current.kind === "creator_content" && (rights !== "creator_permission" || !handle)) return { ok: false, error: "Creator content needs the creator's permission on record and their handle." };
    }
  }
  if (approving) { patch.approved_at = new Date().toISOString(); } else if (patch.status === "pending" || patch.status === "retired") { patch.approved_at = null; }
  patch.updated_at = new Date().toISOString();
  return { ok: true, row: { id: b.id, patch, approving } };
}

/** What the Content agent may know about one asset. */
export type LibraryAsset = { code: string; kind: AssetKind; title: string; orientation: Orientation; durationSeconds: number | null; products: string[]; tags: string[] };
export type AssetRow = { id: string; kind: string; title: string; width: number | null; height: number | null; duration_seconds: number | string | null; product_handles: string[] | null; tags: string[] | null; status: string; rights: string; creator_handle?: string | null } & Partial<RightsFields>;

/** What a permission covers. null / undefined means "not recorded", which is never treated as permitted. */
export type RightsFields = { rights_owner: string | null; can_repost: boolean | null; can_edit: boolean | null; can_website: boolean | null; can_advertise: boolean | null; restrictions: string | null; rights_expires_on: string | null };
export const USES = ["repost", "edit", "website", "advertise"] as const;
export type Use = (typeof USES)[number];
export const USE_LABEL: Record<Use, string> = { repost: "Post as it is", edit: "Cut, crop or caption", website: "Show on the website", advertise: "Paid advertising" };

/**
 * Pure: may this asset be used this way today? Our own footage: yes. Anything else needs the specific permission recorded as true,
 * and an expiry date that has not passed. Not recorded is a no. Returns the reason so the screen can say it.
 */
export function usable(a: Pick<AssetRow, "rights" | "status"> & Partial<RightsFields>, use: Use, today: string): { ok: true } | { ok: false; reason: string } {
  if (a.status !== "approved") return { ok: false, reason: "Not approved." };
  if (!(CLEARED as readonly string[]).includes(a.rights)) return { ok: false, reason: "Rights not recorded." };
  if (a.rights_expires_on && a.rights_expires_on < today) return { ok: false, reason: `Permission expired on ${a.rights_expires_on}.` };
  if (a.rights === "own") return { ok: true };
  const flag = { repost: a.can_repost, edit: a.can_edit, website: a.can_website, advertise: a.can_advertise }[use];
  return flag === true ? { ok: true } : { ok: false, reason: flag === false ? `Not permitted to ${USE_LABEL[use].toLowerCase()}.` : `Permission to ${USE_LABEL[use].toLowerCase()} is not recorded.` };
}
/** The uses a file is cleared for today, for display. */
export const clearedUses = (a: Parameters<typeof usable>[0], today: string): Use[] => USES.filter((u) => usable(a, u, today).ok);

export const assetCode = (id: string) => id.replace(/-/g, "").slice(0, 8);

/** Pure: only approved, rights-cleared assets, with unique codes, reduced to what the agent may see. */
export function toLibrary(rows: AssetRow[], today = new Date().toISOString().slice(0, 10)): LibraryAsset[] {
  const seen = new Set<string>(); const out: LibraryAsset[] = [];
  for (const r of rows) {
    const kind = ASSET_KINDS.find((k) => k === r.kind);
    if (!kind || r.status !== "approved" || !(CLEARED as readonly string[]).includes(r.rights)) continue;
    // Production use (organic posts and carousels built from it) needs the right to post it and to cut or caption it. Our own footage always has both.
    if (!usable(r as never, "repost", today).ok || !usable(r as never, "edit", today).ok) continue;
    if (kind === "creator_content" && (r.rights !== "creator_permission" || !r.creator_handle)) continue;
    const code = assetCode(r.id);
    if (seen.has(code)) continue;
    seen.add(code);
    out.push({ code, kind, title: r.title.slice(0, 120), orientation: orientationOf(r.width, r.height), durationSeconds: r.duration_seconds == null ? null : Number(r.duration_seconds), products: (r.product_handles ?? []).slice(0, 20), tags: (r.tags ?? []).slice(0, 20) });
  }
  return out;
}

export function libraryLine(a: LibraryAsset): string {
  const bits = [`id: lib:${a.code}`, KIND_LABEL[a.kind], a.orientation, a.durationSeconds ? `${Math.round(a.durationSeconds)}s` : null, a.products.length ? `products: ${a.products.join(", ")}` : "brand-wide", a.tags.length ? `tags: ${a.tags.join(", ")}` : null, a.title];
  return "- " + bits.filter(Boolean).join(" | ");
}

/** Pure: a plain summary of what the library can and cannot support, shown on the page and in the agent run. */
export function libraryCoverage(assets: LibraryAsset[]) {
  const vertical = assets.filter((a) => VIDEO_KINDS.includes(a.kind) && a.orientation === "vertical");
  const horizontal = assets.filter((a) => VIDEO_KINDS.includes(a.kind) && a.orientation !== "vertical");
  const photos = assets.filter((a) => PHOTO_KINDS.includes(a.kind));
  const creators = assets.filter((a) => a.kind === "creator_content");
  const products = new Set(assets.flatMap((a) => a.products));
  return { total: assets.length, verticalVideos: vertical.length, otherVideos: horizontal.length, photos: photos.length, creatorContent: creators.length, productsCovered: products.size };
}
