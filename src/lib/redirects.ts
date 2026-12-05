/**
 * Shopify to Next.js redirect map (permanent). Built from three sources so nothing drifts:
 *  1. products whose handle changed on the new site (`proposedHandle`): old handle -> new handle, plus the old
 *     `/collections/:c/products/<old>` form pointing straight at the final URL (no two-hop chains);
 *  2. collections' `legacyHandles` -> the current handle;
 *  3. data/redirects.json for pages, policies and Shopify system URLs.
 * The generic `/collections/:c/products/:p` rule comes last. Tested in tests/redirects.test.ts (no loops, no chains, real targets).
 */
export type Redirect = { source: string; destination: string; permanent: true };
type Cat = { products: { handle: string; proposedHandle?: string }[]; collections: { handle: string; legacyHandles?: string[] }[] };

export function buildRedirects(cat: Cat, extra: { source: string; destination: string }[]): Redirect[] {
  const out: Redirect[] = [];
  const seen = new Set<string>();
  const add = (source: string, destination: string) => {
    if (source === destination || seen.has(source)) return;
    seen.add(source);
    out.push({ source, destination, permanent: true });
  };
  for (const p of cat.products) {
    if (p.proposedHandle && p.proposedHandle !== p.handle) {
      add(`/products/${p.handle}`, `/products/${p.proposedHandle}`);
      add(`/collections/:c/products/${p.handle}`, `/products/${p.proposedHandle}`);
    }
  }
  for (const c of cat.collections) for (const old of c.legacyHandles ?? []) add(`/collections/${old}`, `/collections/${c.handle}`);
  for (const r of extra) add(r.source, r.destination);
  add("/collections/:c/products/:p", "/products/:p");
  return out;
}
