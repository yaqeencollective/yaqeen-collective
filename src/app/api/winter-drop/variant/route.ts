import { NextRequest, NextResponse } from "next/server";
import { getProducts } from "@/lib/commerce";
import { getCampaign } from "@/lib/campaign";
import { allowRequest } from "@/lib/rate-limit";

/** Finds the catalogue variant for a colour and size of the campaign product. Public catalogue data only; no personal data, no price decision (checkout decides the price). */
export async function GET(req: NextRequest) {
  if (!(await allowRequest(req, "wd_variant", 30, 600))) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const c = getCampaign("winter-drop"); const u = new URL(req.url);
  if (!c?.productHandle || u.searchParams.get("handle") !== c.productHandle) return NextResponse.json({ error: "Unknown product." }, { status: 400 });
  const p = (await getProducts()).find((x) => x.handle === c.productHandle);
  if (!p) return NextResponse.json({ error: "This item is not available yet." }, { status: 404 });
  const colour = (u.searchParams.get("colour") ?? "").toLowerCase(), size = (u.searchParams.get("size") ?? "").toLowerCase();
  const v = p.variants.find((x) => { const o = Object.values(x.selectedOptions ?? {}).map((y) => String(y).toLowerCase()); return (!colour || o.includes(colour)) && (!size || o.includes(size)); });
  return v ? NextResponse.json({ variantId: v.id }) : NextResponse.json({ error: "We could not match that colour and size. Please reply to our email." }, { status: 404 });
}
