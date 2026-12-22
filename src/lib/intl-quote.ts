import type { Product } from "./commerce/types";
import { packedWeightG, quoteAll, quoteInternational, type IntlConfig, type Quote, type Service } from "./intl-shipping";

type Demand = Map<string, number>;

/**
 * Server-side packed weight of a re-priced bag: sum of recorded unit weights x quantity, plus the weighed outer packaging.
 * Null (so no international price) if any item has no recorded weight, packaging was not weighed, or the bag holds a gift box
 * (box weights are not recorded yet, so a box is never priced by guesswork).
 */
export function bagWeightG(cfg: IntlConfig, products: Product[], demand: Demand, hasBundles: boolean, weights: Map<string, number>): number | null {
  if (hasBundles) return null;
  const byVariant = new Map<string, string>();
  for (const p of products) for (const v of p.variants) byVariant.set(v.id, p.handle);
  const items: { weightG: number | null; quantity: number }[] = [];
  for (const [variantId, quantity] of demand) {
    const handle = byVariant.get(variantId);
    items.push({ weightG: handle ? weights.get(handle) ?? null : null, quantity });
  }
  return packedWeightG(cfg, items);
}

export function quotesForBag(cfg: IntlConfig, country: string, weightG: number | null): Quote[] {
  return quoteAll(cfg, country, weightG);
}
export function quoteForBag(cfg: IntlConfig, country: string, service: Service, weightG: number | null): Quote {
  return quoteInternational(cfg, country, service, weightG);
}
