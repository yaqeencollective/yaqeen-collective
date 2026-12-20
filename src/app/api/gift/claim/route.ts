import { NextRequest, NextResponse } from "next/server";
import { collectingCustomerData, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { hashToken, inviteState, parseClaim } from "@/lib/gift";
import { dbReady } from "@/lib/db-ready";
import { getProduct } from "@/lib/commerce";
import { allowRequest } from "@/lib/rate-limit";

/**
 * Claim a private gift. Single-use is enforced by one atomic UPDATE … WHERE status='issued' (a second request
 * matches zero rows). The recipient chooses only from the products allowed on their invite, within the value cap.
 */
export async function POST(req: NextRequest) {
  if (!collectingCustomerData()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });
  const parsed = parseClaim(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (!dbReady()) return NextResponse.json({ error: "This invitation can't be claimed right now." }, { status: 503 });
  if (!(await allowRequest(req, "gift-claim", 10, 600))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  const c = parsed.value;
  const hash = await hashToken(c.token);
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const { data: inv } = await db.from("gift_invites").select("id,status,expires_at,allowed_handles,value_cap_pence").eq("token_hash", hash).maybeSingle();
    const state = inviteState(inv);
    if (state !== "ok" || !inv) return NextResponse.json({ error: state === "claimed" ? "This gift has already been claimed." : "This invitation is no longer valid." }, { status: 409 });

    const product = await getProduct(c.handle);
    const variant = product?.variants.find((v) => v.id === c.variantId);
    if (!product || !variant || !variant.availableForSale || !inv.allowed_handles.includes(product.handle))
      return NextResponse.json({ error: "That item isn't available for this gift. Please choose another." }, { status: 400 });
    if (Math.round(parseFloat(variant.price.amount) * 100) > inv.value_cap_pence)
      return NextResponse.json({ error: "That item is above the value of this gift." }, { status: 400 });

    const { data: won } = await db
      .from("gift_invites").update({ status: "claimed", claimed_at: new Date().toISOString() })
      .eq("id", inv.id).eq("status", "issued").select("id");
    if (!won?.length) return NextResponse.json({ error: "This gift has already been claimed." }, { status: 409 });

    const { error } = await db.from("gift_claims").insert({ invite_id: inv.id, product_handle: product.handle, variant_id: variant.id, address: c.address, message: c.message || null });
    if (error) {
      await db.from("gift_invites").update({ status: "issued", claimed_at: null }).eq("id", inv.id); // release so they can retry
      throw error;
    }
    await db.from("customer_events").insert({ type: "gift_claimed", payload: { inviteId: inv.id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
