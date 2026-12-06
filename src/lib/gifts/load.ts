import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { dbReady } from "../db-ready";
import { giftConfig, normalizeGiftConfig } from "./config";
import type { GiftConfig } from "./types";

type Row = Record<string, unknown>;

/** Pure: dashboard rows (snake_case) over the local defaults. A missing or empty table falls back to the local value, never to "on". */
export function configFromRows(rows: { settings?: Row | null; boxes?: Row[] | null; presets?: Row[] | null }, fallback: GiftConfig = giftConfig()): GiftConfig {
  const s = rows.settings ?? null;
  const boxes = (rows.boxes ?? []).filter((b) => b.active !== false);
  const presets = rows.presets ?? [];
  return normalizeGiftConfig({
    purchasingEnabled: s ? s.purchasing_enabled === true : false,
    messageMax: s?.message_max ?? fallback.messageMax,
    tiers: Array.isArray(s?.tiers) ? s!.tiers : fallback.tiers,
    categories: Array.isArray(s?.categories) && (s!.categories as unknown[]).length ? s!.categories : fallback.categories,
    boxes: boxes.length
      ? [...boxes].sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0)).map((b) => ({ id: b.id, title: b.title, blurb: b.blurb, pricePence: b.price_pence, capacityUnits: b.capacity_units, maxItems: b.max_items, purchasable: b.purchasable, stockVariantId: b.stock_variant_id, measured: b.measured, dimensions: b.dimensions }))
      : fallback.boxes,
    presets: presets.length ? presets.map((p) => ({ key: p.key, title: p.title, blurb: p.blurb, audience: p.audience, status: p.status, boxId: p.box_id, items: p.items, sort: p.sort })) : fallback.presets,
  });
}

/** The live gift configuration: dashboard tables when a database is connected, otherwise data/gifts.json. Any failure falls back to the local, purchasing-off file. */
export async function loadGiftConfig(): Promise<GiftConfig> {
  if (!dbReady()) return giftConfig();
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const [s, b, p] = await Promise.all([db.from("gift_settings").select("*").maybeSingle(), db.from("gift_boxes").select("*"), db.from("gift_presets").select("*")]);
    if (s.error || b.error || p.error) return giftConfig();
    return configFromRows({ settings: s.data as Row | null, boxes: b.data as Row[], presets: p.data as Row[] });
  } catch {
    return giftConfig();
  }
}

/** For rendering pages only. Short-lived and tagged "gifts" so a dashboard save refreshes it. Checkout and the waiting list use `loadGiftConfig` (never cached). */
export async function cachedGiftConfig(): Promise<GiftConfig> {
  "use cache";
  cacheLife("minutes");
  cacheTag("gifts");
  return loadGiftConfig();
}
