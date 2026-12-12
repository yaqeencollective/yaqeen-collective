import type { CatalogueItem, Pack } from "../agents/content-pack";
import type { LibraryAsset } from "../content-library";
import { claimFlags, type Pillar } from "./content";

/**
 * Turns a checked weekly pack from the Content Agent into editable calendar drafts. Pure: no database, no model.
 * Nothing here approves anything: every row is a draft the founder edits, regenerates and approves.
 */
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const PILLAR_FOR: Record<string, Pillar> = { educate: "product_education", acquire: "problem_solution", prepare_ramadan: "islamic_lifestyle", brand: "brand_story", waitlist: "product_education" };
const ASSET = /^(photo:[a-z0-9-]+:\d{1,2}|lib:[A-Za-z0-9_-]+|site:[a-z-]+)$/;

export type DraftRow = {
  stage: "draft" | "awaiting_assets"; pillar: Pillar; platform: "instagram" | "tiktok" | "both"; format: "reel" | "carousel" | "story" | "photo" | "video";
  title: string; objective: string; audience: string; hook: string; structure: string | null; script: string | null; visual_direction: string | null;
  shot_list: string[]; asset_ids: string[]; missing_footage: string | null; on_screen_text: string[]; caption: string | null; cta: string | null;
  product_handles: string[]; commercial_purpose: string; publish_on: string | null; source: "agent"; flags: string[];
};

const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** The Monday after `from` (a YYYY-MM-DD date). A pack is for the coming week. */
export function nextMonday(from: string): string {
  const d = new Date(`${from}T00:00:00Z`);
  const add = ((8 - d.getUTCDay()) % 7) || 7;
  return new Date(d.getTime() + add * 86_400_000).toISOString().slice(0, 10);
}
const plus = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export function packToDrafts(pack: Pack, catalogue: CatalogueItem[], library: LibraryAsset[], today: string): DraftRow[] {
  const monday = nextMonday(today);
  const title = (h: unknown) => catalogue.find((c) => c.handle === h)?.title ?? String(h);
  const rows: DraftRow[] = [];
  const base = (e: Record<string, unknown>) => {
    const cta = (e.cta ?? {}) as { text?: unknown };
    return {
      pillar: PILLAR_FOR[String(e.objective)] ?? "product_education", objective: s(String(e.objective).replace("_", " "), 200), audience: s(e.audience, 200), hook: s(e.hook, 200),
      asset_ids: list(e.assets).filter((a) => ASSET.test(a)).slice(0, 30), cta: s(cta.text, 120) || null, product_handles: [String(e.product_handle)], source: "agent" as const,
      commercial_purpose: s(`${String(e.objective).replace("_", " ")} for ${s(e.audience, 120)}`, 300),
    };
  };
  for (const d of pack.days) {
    const i = Math.max(0, DAYS.indexOf(String(d.day)));
    const b = base(d);
    rows.push({ ...b, stage: "draft", platform: d.channel === "tiktok" ? "tiktok" : "instagram", format: (["reel", "carousel", "story", "photo"].includes(String(d.format)) ? d.format : "photo") as DraftRow["format"],
      title: s(`${String(d.day).toUpperCase()} ${d.channel === "tiktok" ? "TikTok" : "Instagram"}: ${title(d.product_handle)}`, 160), structure: null, script: null, visual_direction: null, shot_list: [], missing_footage: null,
      on_screen_text: [], caption: s(d.caption, 2200) || null, publish_on: plus(monday, i), flags: [] });
  }
  // A video or carousel concept is the production brief for a day already in the plan: it takes the first unclaimed day of the same format.
  const claim = (format: string) => { const r = rows.find((x) => x.format === format && !(x as DraftRow & { taken?: boolean }).taken); if (r) (r as DraftRow & { taken?: boolean }).taken = true; return r?.publish_on ?? null; };
  for (const v of pack.videos) {
    const beats = list(v.beats); const missing = s(v.footage_needed, 600);
    rows.push({ ...base(v), stage: /^none\b/i.test(missing) ? "draft" : "awaiting_assets", platform: "both", format: "reel", title: s(`Video: ${s(v.title, 140)}`, 160), structure: s(beats.map((x, n) => `${n + 1}. ${x}`).join(" "), 400),
      script: s(beats.map((x, n) => `${n + 1}. ${x}`).join("\n"), 4000), visual_direction: null, shot_list: beats.map((x) => x.slice(0, 240)), missing_footage: missing || null, on_screen_text: list(v.on_screen_text).slice(0, 12), caption: null, publish_on: claim("reel"), flags: [] });
  }
  for (const c of pack.carousels) {
    const slides = (Array.isArray(c.slides) ? c.slides : []) as { headline?: unknown; body?: unknown }[];
    rows.push({ ...base(c), stage: "draft", platform: "instagram", format: "carousel", title: s(`Carousel: ${s(c.title, 140)}`, 160), structure: `${slides.length} slides`, script: null, visual_direction: null,
      // One slide per line as "headline | body": the carousel studio reads this back into editable slides.
      shot_list: slides.map((x) => `${s(x.headline, 80)} | ${s(x.body, 150)}`), missing_footage: null, on_screen_text: [], caption: null, publish_on: claim("carousel"), flags: [] });
  }
  return rows.map(({ ...r }) => {
    const row = r as DraftRow & { taken?: boolean }; delete row.taken;
    row.flags = claimFlags({ hook: row.hook, script: row.script, caption: row.caption, cta: row.cta, on_screen_text: row.on_screen_text, asset_ids: row.asset_ids, product_handles: row.product_handles }, catalogue, library);
    return row;
  });
}
