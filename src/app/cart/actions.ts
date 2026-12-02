"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cartProvider } from "@/lib/commerce";

import { CART_COOKIE } from "@/lib/cart";
const cookieOptions = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 30 };

export type AddToCartState = { status: "idle" | "added" | "unavailable" | "error"; message?: string };

export async function addToCart(_prev: AddToCartState, formData: FormData): Promise<AddToCartState> {
  const variantId = String(formData.get("variantId") ?? "");
  const quantity = Math.min(10, Math.max(1, Number(formData.get("quantity") ?? 1) || 1));
  if (!variantId) return { status: "error", message: "Please choose an option." };

  try {
    const commerce = await cartProvider();
    const jar = await cookies();
    const existing = jar.get(CART_COOKIE)?.value;
    const lines = [{ variantId, quantity }];

    let cart = existing ? await commerce.addToCart(existing, lines) : null;
    if (!cart) cart = await commerce.createCart(lines);
    if (!cart) {
      return { status: "unavailable", message: "Checkout isn't connected in this preview yet." };
    }
    jar.set(CART_COOKIE, cart.id, cookieOptions);
    return { status: "added", message: "Added to your bag." };
  } catch (err) {
    console.error("addToCart failed", err);
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}

export async function updateLine(formData: FormData) {
  const lineId = String(formData.get("lineId") ?? "");
  const quantity = Math.max(0, Number(formData.get("quantity") ?? 0) || 0);
  const jar = await cookies();
  const cartId = jar.get(CART_COOKIE)?.value;
  if (cartId && lineId) await (await cartProvider()).updateCartLine(cartId, lineId, quantity);
  redirect("/cart");
}
