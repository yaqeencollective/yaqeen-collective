/**
 * Provider-neutral commerce types. The UI only ever imports these —
 * never Shopify, Medusa or Stripe types — so the backend can be swapped.
 */

export type Money = { amount: string; currencyCode: string };

export type ProductImage = { url: string; alt: string; width?: number; height?: number };

export type ProductVariant = {
  id: string;
  title: string;
  price: Money;
  compareAtPrice: Money | null;
  availableForSale: boolean;
  selectedOptions: Record<string, string>;
  image?: ProductImage;
};

export type Product = {
  id: string;
  handle: string;
  title: string;
  subtitle?: string;
  type: string;
  summary: string;
  body: string;
  specs: Record<string, string>;
  highlights: string[];
  hadith?: { text: string; source: string };
  sizeGuide?: string;
  options: { name: string; values: string[] }[];
  variants: ProductVariant[];
  images: ProductImage[];
  priceRange: { min: Money; max: Money };
  availableForSale: boolean;
};

export type Collection = {
  handle: string;
  title: string;
  description?: string;
  productHandles: string[];
};

export type CartLine = {
  id: string;
  quantity: number;
  variant: ProductVariant;
  productTitle: string;
  productHandle: string;
};

export type Cart = {
  id: string;
  lines: CartLine[];
  totalQuantity: number;
  subtotal: Money;
  checkoutUrl: string | null;
};

export interface CommerceProvider {
  readonly name: string;
  getProducts(): Promise<Product[]>;
  getProduct(handle: string): Promise<Product | null>;
  getCollections(): Promise<Collection[]>;
  getCollection(handle: string): Promise<{ collection: Collection; products: Product[] } | null>;
  /** Cart operations. Providers without a cart (local catalogue) return null. */
  createCart(lines: { variantId: string; quantity: number }[]): Promise<Cart | null>;
  getCart(cartId: string): Promise<Cart | null>;
  addToCart(cartId: string, lines: { variantId: string; quantity: number }[]): Promise<Cart | null>;
  updateCartLine(cartId: string, lineId: string, quantity: number): Promise<Cart | null>;
}
