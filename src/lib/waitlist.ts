/**
 * Waiting-list submissions: validation and normalisation (pure). The API route loads products and gift config on the server
 * and calls this; the browser's claims about titles, options or prices are never trusted or stored.
 */
import type { Product } from "./commerce/types";
import { productAvailability } from "./availability";
import { evaluateSelection } from "./gifts/engine";
import type { GiftConfig } from "./gifts/types";
import { EMAIL_RE } from "./newsletter";

export type WaitlistKind = "product" | "gift_box";

export type WaitlistRecord = {
  kind: WaitlistKind;
  email: string;
  productHandle: string | null;
  productTitle: string | null;
  colour: string | null;
  size: string | null;
  /** Gift box selection as the server resolved it (no browser-supplied labels). */
  gift: null | {
    boxId: string;
    presetKey: string | null;
    items: { variantId: string; productHandle: string; title: string; variantTitle: string; category: string; quantity: number }[];
    message: string;
    provisionalTotalPence: number;
    capacityUsed: number;
    capacityMax: number;
  };
  consent: boolean;
  source: string;
  /** Idempotency: the same person asking for the same thing twice is one row. */
  dedupeKey: string;
};

export type WaitlistResult = { ok: true; record: WaitlistRecord } | { ok: false; error: string };

const SOURCES = ["winter", "gifts", "product", "ramadan", "other"] as const;
const clean = (v: unknown, max = 60) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const canon = (values: string[], v: string) => values.find((x) => x.toLowerCase() === v.toLowerCase());

function optionValues(p: Product, names: string[]) {
  const o = p.options.find((x) => names.includes(x.name));
  return o ? o.values : [];
}

export function validateWaitlist(body: unknown, products: Product[], gifts: GiftConfig): WaitlistResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const email = clean(b.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Please enter a valid email address." };
  const source = (SOURCES as readonly string[]).includes(String(b.source)) ? String(b.source) : "other";
  const consent = b.consent === true;

  if (b.gift && typeof b.gift === "object") {
    const g = b.gift as Record<string, unknown>;
    const ev = evaluateSelection({ boxId: g.boxId, items: g.items, message: g.message }, products, gifts);
    // Availability is irrelevant for a waiting list; only a structurally impossible box is refused.
    if (!ev.valid) return { ok: false, error: ev.errors[0] ?? "That gift box cannot be made." };
    const presetKey = typeof g.presetKey === "string" && gifts.presets.some((p) => p.key === g.presetKey) ? g.presetKey : null;
    const items = ev.lines.map((l) => ({ variantId: l.variantId, productHandle: l.productHandle, title: l.title, variantTitle: l.variantTitle, category: l.category, quantity: l.quantity }));
    const key = "gift:" + items.map((i) => `${i.variantId}x${i.quantity}`).sort().join(",") + `@${ev.box!.id}`;
    return {
      ok: true,
      record: {
        kind: "gift_box", email, productHandle: null, productTitle: null, colour: null, size: null, consent, source,
        gift: { boxId: ev.box!.id, presetKey, items, message: ev.message, provisionalTotalPence: ev.pricing.totalPence, capacityUsed: ev.capacity.used, capacityMax: ev.capacity.max },
        dedupeKey: key,
      },
    };
  }

  const handle = clean(b.productHandle, 100);
  const product = products.find((p) => p.handle === handle);
  if (!product) return { ok: false, error: "Choose what you would like to hear about." };
  const a = productAvailability(product);
  if (!a.canRegisterInterest) return { ok: false, error: "This is already available to buy." };

  let colour: string | null = null;
  const colourIn = clean(b.colour, 40);
  if (colourIn) {
    colour = canon(optionValues(product, ["Colour", "Color"]), colourIn) ?? null;
    if (!colour) return { ok: false, error: "That colour is not one we are planning." };
  }
  let size: string | null = null;
  const sizeIn = clean(b.size, 20);
  if (sizeIn) {
    size = canon(optionValues(product, ["Size"]), sizeIn) ?? null;
    if (!size) return { ok: false, error: "That size is not one we are planning." };
  }
  return {
    ok: true,
    record: {
      kind: "product", email, productHandle: product.handle, productTitle: product.title, colour, size, gift: null, consent, source,
      dedupeKey: `product:${product.handle}:${colour ?? "-"}:${size ?? "-"}`,
    },
  };
}
