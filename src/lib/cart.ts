import "server-only";
import { cookies } from "next/headers";
import { cartProvider } from "@/lib/commerce";

export const CART_COOKIE = "yaqeen_cart";

/** Reads the visitor's cart (server components only — not exposed as an action). */
export async function readCart() {
  const cartId = (await cookies()).get(CART_COOKIE)?.value;
  if (!cartId) return null;
  try {
    return await (await cartProvider()).getCart(cartId);
  } catch {
    return null;
  }
}
