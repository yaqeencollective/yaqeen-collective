/**
 * Gift configuration: boxes, category rules, bundle tiers and presets.
 * Source today: data/gifts.json. When Supabase is live the dashboard edits `gift_boxes` / `gift_presets` / site_content
 * `config.gifts` and `normalizeGiftConfig` validates whatever comes back, so a bad row can never break the page or enable purchasing.
 */
import raw from "../../../data/gifts.json";
import type { BundleTier, CategoryRule, GiftBox, GiftConfig, GiftPreset, PresetItem } from "./types";
import type { GiftCategory } from "../commerce/types";

const CATEGORIES: GiftCategory[] = ["quran", "prayer_mat", "kufi", "shemagh", "thobe", "djellaba", "hijab", "abaya"];
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
const int = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};
const id = (v: unknown) => (typeof v === "string" && /^[a-z0-9][a-z0-9-]{0,40}$/.test(v) ? v : undefined);

export function normalizeGiftConfig(input: unknown): GiftConfig {
  const c = isObj(input) ? input : {};
  const boxes: GiftBox[] = [];
  for (const b of Array.isArray(c.boxes) ? c.boxes : []) {
    if (!isObj(b)) continue;
    const bid = id(b.id), title = str(b.title, 80);
    if (!bid || !title || boxes.some((x) => x.id === bid)) continue;
    boxes.push({
      id: bid, title, blurb: str(b.blurb, 160), pricePence: int(b.pricePence, 0, 50_000, 0), capacityUnits: int(b.capacityUnits, 1, 200, 1),
      maxItems: b.maxItems == null ? undefined : int(b.maxItems, 1, 50, 12), purchasable: b.purchasable === true,
      stockVariantId: str(b.stockVariantId, 80), measured: b.measured === true, dimensions: str(b.dimensions, 80),
    });
  }
  const categories: CategoryRule[] = [];
  for (const r of Array.isArray(c.categories) ? c.categories : []) {
    if (!isObj(r) || !CATEGORIES.includes(r.category as GiftCategory) || categories.some((x) => x.category === r.category)) continue;
    const label = str(r.label, 40);
    if (label) categories.push({ category: r.category as GiftCategory, label, max: int(r.max, 1, 10, 1), futureNote: str(r.futureNote, 120) });
  }
  const tiers: BundleTier[] = (Array.isArray(c.tiers) ? c.tiers : [])
    .filter(isObj).map((t) => ({ minItems: int(t.minItems, 2, 50, 99), percent: int(t.percent, 0, 40, 0) }))
    .filter((t) => t.percent > 0).sort((a, b) => a.minItems - b.minItems);
  const presets: GiftPreset[] = [];
  for (const p of Array.isArray(c.presets) ? c.presets : []) {
    if (!isObj(p)) continue;
    const key = id(p.key), title = str(p.title, 60), boxId = id(p.boxId);
    if (!key || !title || !boxId || presets.some((x) => x.key === key)) continue;
    const items: PresetItem[] = [];
    for (const i of Array.isArray(p.items) ? p.items : []) {
      if (!isObj(i) || !CATEGORIES.includes(i.category as GiftCategory)) continue;
      const options = isObj(i.options) ? Object.fromEntries(Object.entries(i.options).filter(([, v]) => typeof v === "string").map(([k, v]) => [k.slice(0, 30), String(v).slice(0, 40)])) : undefined;
      items.push({ category: i.category as GiftCategory, productHandle: str(i.productHandle, 100), options, quantity: i.quantity == null ? 1 : int(i.quantity, 1, 10, 1) });
    }
    presets.push({
      key, title, blurb: str(p.blurb, 200), boxId, items, sort: int(p.sort, 0, 999, 100),
      audience: p.audience === "women" || p.audience === "couples" ? p.audience : "men",
      status: p.status === "live" ? "live" : "coming_soon",
    });
  }
  presets.sort((a, b) => a.sort - b.sort);
  return {
    purchasingEnabled: c.purchasingEnabled === true,
    messageMax: int(c.messageMax, 40, 600, 240),
    boxes, categories, tiers, presets,
  };
}

export const giftConfig = (): GiftConfig => normalizeGiftConfig(raw);
