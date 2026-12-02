import "server-only";
import type { Cart, Collection, CommerceProvider, Money, Product, ProductVariant } from "../types";
import catalogue from "../../../../data/catalogue.json";

/**
 * Shopify Storefront API adapter. Runs on the server only so the Storefront
 * access token never reaches the browser. Checkout stays on Shopify
 * (cart.checkoutUrl) during the migration.
 *
 * Env: SHOPIFY_STORE_DOMAIN, SHOPIFY_STOREFRONT_PRIVATE_TOKEN, SHOPIFY_API_VERSION
 */

const API_VERSION = process.env.SHOPIFY_API_VERSION ?? "2026-10";

/** Editorial fields that Shopify stores as one HTML blob are taken from the verified catalogue. */
type Enrichment = {
  subtitle?: string;
  summary: string;
  body: string;
  specs: Record<string, string>;
  highlights: string[];
  hadith?: { text: string; source: string };
  sizeGuide?: string;
};
const enrichment = new Map<string, Enrichment>();
const legacyHandle = new Map<string, string>();
for (const p of catalogue.products as Array<(typeof catalogue.products)[number] & { proposedHandle?: string; hadith?: Enrichment["hadith"]; sizeGuide?: string }>) {
  const e: Enrichment = { subtitle: p.subtitle, summary: p.summary, body: p.body, specs: p.specs as Record<string, string>, highlights: p.highlights, hadith: p.hadith, sizeGuide: p.sizeGuide };
  enrichment.set(p.handle, e);
  if (p.proposedHandle) {
    enrichment.set(p.proposedHandle, e);
    legacyHandle.set(p.proposedHandle, p.handle);
  }
}

async function storefront<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  const token = process.env.SHOPIFY_STOREFRONT_PRIVATE_TOKEN;
  if (!domain || !token) throw new Error("Shopify env vars are not set");

  const res = await fetch(`https://${domain}/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Shopify-Storefront-Private-Token": token,
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`Shopify Storefront API ${res.status}`);
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join("; "));
  return json.data as T;
}

const PRODUCT_FIELDS = /* GraphQL */ `
  fragment ProductFields on Product {
    id handle title productType availableForSale
    options { name optionValues { name } }
    images(first: 10) { nodes { url altText width height } }
    priceRange { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } }
    variants(first: 50) {
      nodes {
        id title availableForSale
        price { amount currencyCode }
        compareAtPrice { amount currencyCode }
        selectedOptions { name value }
        image { url altText width height }
      }
    }
  }
`;

type SfImage = { url: string; altText: string | null; width: number; height: number };
type SfProduct = {
  id: string; handle: string; title: string; productType: string; availableForSale: boolean;
  options: { name: string; optionValues: { name: string }[] }[];
  images: { nodes: SfImage[] };
  priceRange: { minVariantPrice: Money; maxVariantPrice: Money };
  variants: { nodes: Array<{ id: string; title: string; availableForSale: boolean; price: Money; compareAtPrice: Money | null; selectedOptions: { name: string; value: string }[]; image: SfImage | null }> };
};

/** Only show a compare-at price when it is genuinely higher than the price (no misleading discounts). */
function validCompareAt(price: Money, compareAt: Money | null): Money | null {
  return compareAt && Number(compareAt.amount) > Number(price.amount) ? compareAt : null;
}

function mapProduct(p: SfProduct): Product {
  const e = enrichment.get(p.handle);
  const img = (i: SfImage) => ({ url: i.url, alt: i.altText || p.title, width: i.width, height: i.height });
  const hasRealOptions = !(p.options.length === 1 && p.options[0].name === "Title");
  const variants: ProductVariant[] = p.variants.nodes.map((v) => ({
    id: v.id,
    title: v.title,
    price: v.price,
    compareAtPrice: validCompareAt(v.price, v.compareAtPrice),
    availableForSale: v.availableForSale,
    selectedOptions: hasRealOptions ? Object.fromEntries(v.selectedOptions.map((o) => [o.name, o.value])) : {},
    image: v.image ? img(v.image) : undefined,
  }));
  return {
    id: p.id,
    handle: p.handle,
    title: p.title,
    subtitle: e?.subtitle,
    type: p.productType || "",
    summary: e?.summary ?? "",
    body: e?.body ?? "",
    specs: e?.specs ?? {},
    highlights: e?.highlights ?? [],
    hadith: e?.hadith,
    sizeGuide: e?.sizeGuide,
    options: hasRealOptions ? p.options.map((o) => ({ name: o.name, values: o.optionValues.map((v) => v.name) })) : [],
    variants,
    images: p.images.nodes.map(img),
    priceRange: { min: p.priceRange.minVariantPrice, max: p.priceRange.maxVariantPrice },
    availableForSale: p.availableForSale,
  };
}

const CART_FIELDS = /* GraphQL */ `
  fragment CartFields on Cart {
    id checkoutUrl totalQuantity
    cost { subtotalAmount { amount currencyCode } }
    lines(first: 100) {
      nodes {
        id quantity
        merchandise {
          ... on ProductVariant {
            id title availableForSale
            price { amount currencyCode }
            compareAtPrice { amount currencyCode }
            selectedOptions { name value }
            image { url altText width height }
            product { title handle }
          }
        }
      }
    }
  }
`;

type SfCart = {
  id: string; checkoutUrl: string; totalQuantity: number;
  cost: { subtotalAmount: Money };
  lines: { nodes: Array<{ id: string; quantity: number; merchandise: SfProduct["variants"]["nodes"][number] & { product: { title: string; handle: string } } }> };
};

function mapCart(c: SfCart | null): Cart | null {
  if (!c) return null;
  return {
    id: c.id,
    checkoutUrl: c.checkoutUrl,
    totalQuantity: c.totalQuantity,
    subtotal: c.cost.subtotalAmount,
    lines: c.lines.nodes.map((l) => ({
      id: l.id,
      quantity: l.quantity,
      productTitle: l.merchandise.product.title,
      productHandle: l.merchandise.product.handle,
      variant: {
        id: l.merchandise.id,
        title: l.merchandise.title,
        price: l.merchandise.price,
        compareAtPrice: validCompareAt(l.merchandise.price, l.merchandise.compareAtPrice),
        availableForSale: l.merchandise.availableForSale,
        selectedOptions: Object.fromEntries(l.merchandise.selectedOptions.map((o) => [o.name, o.value])),
        image: l.merchandise.image ? { url: l.merchandise.image.url, alt: l.merchandise.image.altText || l.merchandise.product.title } : undefined,
      },
    })),
  };
}

type Lines = { variantId: string; quantity: number }[];
const toInput = (lines: Lines) => lines.map((l) => ({ merchandiseId: l.variantId, quantity: l.quantity }));

export const shopifyProvider: CommerceProvider = {
  name: "shopify",

  async getProducts() {
    const d = await storefront<{ products: { nodes: SfProduct[] } }>(
      `${PRODUCT_FIELDS} query { products(first: 100, sortKey: BEST_SELLING) { nodes { ...ProductFields } } }`,
    );
    return d.products.nodes.map(mapProduct);
  },

  async getProduct(handle) {
    const q = `${PRODUCT_FIELDS} query($handle: String!) { product(handle: $handle) { ...ProductFields } }`;
    let d = await storefront<{ product: SfProduct | null }>(q, { handle });
    const legacy = legacyHandle.get(handle);
    if (!d.product && legacy) d = await storefront<{ product: SfProduct | null }>(q, { handle: legacy });
    return d.product ? mapProduct(d.product) : null;
  },

  async getCollections() {
    const d = await storefront<{ collections: { nodes: Array<{ handle: string; title: string; description: string; products: { nodes: { handle: string }[] } }> } }>(
      `query { collections(first: 50) { nodes { handle title description products(first: 100) { nodes { handle } } } } }`,
    );
    return d.collections.nodes.map<Collection>((c) => ({
      handle: c.handle,
      title: c.title,
      description: c.description || undefined,
      productHandles: c.products.nodes.map((p) => p.handle),
    }));
  },

  async getCollection(handle) {
    const d = await storefront<{ collection: { handle: string; title: string; description: string; products: { nodes: SfProduct[] } } | null }>(
      `${PRODUCT_FIELDS} query($handle: String!) { collection(handle: $handle) { handle title description products(first: 100) { nodes { ...ProductFields } } } }`,
      { handle },
    );
    if (!d.collection) return null;
    const products = d.collection.products.nodes.map(mapProduct);
    return {
      collection: { handle: d.collection.handle, title: d.collection.title, description: d.collection.description || undefined, productHandles: products.map((p) => p.handle) },
      products,
    };
  },

  async createCart(lines) {
    const d = await storefront<{ cartCreate: { cart: SfCart | null } }>(
      `${CART_FIELDS} mutation($lines: [CartLineInput!]) { cartCreate(input: { lines: $lines }) { cart { ...CartFields } userErrors { message } } }`,
      { lines: toInput(lines) },
    );
    return mapCart(d.cartCreate.cart);
  },

  async getCart(cartId) {
    const d = await storefront<{ cart: SfCart | null }>(`${CART_FIELDS} query($id: ID!) { cart(id: $id) { ...CartFields } }`, { id: cartId });
    return mapCart(d.cart);
  },

  async addToCart(cartId, lines) {
    const d = await storefront<{ cartLinesAdd: { cart: SfCart | null } }>(
      `${CART_FIELDS} mutation($id: ID!, $lines: [CartLineInput!]!) { cartLinesAdd(cartId: $id, lines: $lines) { cart { ...CartFields } userErrors { message } } }`,
      { id: cartId, lines: toInput(lines) },
    );
    return mapCart(d.cartLinesAdd.cart);
  },

  async updateCartLine(cartId, lineId, quantity) {
    const d = await storefront<{ cartLinesUpdate: { cart: SfCart | null } }>(
      `${CART_FIELDS} mutation($id: ID!, $lines: [CartLineUpdateInput!]!) { cartLinesUpdate(cartId: $id, lines: $lines) { cart { ...CartFields } userErrors { message } } }`,
      { id: cartId, lines: [{ id: lineId, quantity }] },
    );
    return mapCart(d.cartLinesUpdate.cart);
  },
};
