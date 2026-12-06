/** How a gift box lives in the bag: one line, price from the server's evaluation at add time, components kept so the line can be re-sent for validation. */
export type BagBundle = {
  boxId: string;
  boxTitle: string;
  presetKey?: string | null;
  items: { variantId: string; productHandle: string; title: string; variantTitle: string; quantity: number }[];
  message: string;
};

/** Stable id for a box configuration: the same box with the same pieces and message merges into one line. */
export function bundleKey(b: Pick<BagBundle, "boxId" | "items" | "message">): string {
  const s = `${b.boxId}|${[...b.items].map((i) => `${i.variantId}x${i.quantity}`).sort().join(",")}|${b.message}`;
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `bundle:${b.boxId}:${(h >>> 0).toString(36)}`;
}

type BagLike = { variantId: string; quantity: number; bundle?: BagBundle };

/** Splits the bag into what /api/checkout takes: plain lines (ids and quantities) and gift boxes (selection and quantity). No prices either way. */
export function splitBag(items: BagLike[]) {
  return {
    items: items.filter((i) => !i.bundle).map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    bundles: items.filter((i) => i.bundle).map((i) => ({ boxId: i.bundle!.boxId, presetKey: i.bundle!.presetKey ?? undefined, items: i.bundle!.items.map((c) => ({ variantId: c.variantId, quantity: c.quantity })), message: i.bundle!.message, quantity: i.quantity })),
  };
}
