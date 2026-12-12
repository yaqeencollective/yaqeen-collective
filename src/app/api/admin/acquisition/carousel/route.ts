import { NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import catalogue from "../../../../../../data/catalogue.json";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { SIZES, TEMPLATES, TEMPLATE_LABEL, validateDeck, type Deck } from "@/lib/carousel/spec";
import { deckFromItem } from "@/lib/carousel/deck";
import { catalogueResolver, renderSlidePng, zipStore } from "@/lib/carousel/render";

/**
 * Carousel studio (Part 2A). Draws slides from our own templates and our own product photographs, on this server, with no model call and no cost.
 * GET gives the editable deck for a calendar item; POST renders one slide (PNG) or the whole deck (ZIP). Nothing is posted anywhere.
 */
export const runtime = "nodejs";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Product = { handle: string; title: string; images?: { file: string }[] };
const products = ((catalogue as unknown as { products?: Product[] }).products ?? (catalogue as unknown as Product[])) as Product[];

export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const id = new URL(req.url).searchParams.get("itemId") ?? "";
    let deck: Deck = { size: "instagram_portrait", slides: [{ template: "cover", headline: "" }], showBrand: true, showCounter: true }; let title = "New carousel"; let handles: string[] = [];
    if (id) {
      if (!UUID.test(id)) return bad("Unknown item.");
      const { data: it } = await db.from("content_items").select("id,title,hook,cta,shot_list,product_handles,platform").eq("id", id).maybeSingle();
      if (!it) return bad("Unknown item.", 404);
      deck = deckFromItem(it as never); title = String(it.title); handles = (it.product_handles as string[]) ?? [];
    }
    const photos = products.filter((p) => !handles.length || handles.includes(p.handle)).flatMap((p) => (p.images ?? []).slice(0, 8).map((_, n) => ({ ref: `photo:${p.handle}:${n + 1}`, label: `${p.title} (photo ${n + 1})` })));
    return NextResponse.json({ title, deck, photos, templates: TEMPLATES.map((t) => ({ key: t, label: TEMPLATE_LABEL[t] })), sizes: Object.entries(SIZES).map(([key, v]) => ({ key, label: v.label })) });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const b = (await req.json().catch(() => null)) as { deck?: unknown; slide?: number; format?: string; itemId?: string } | null;
    const v = validateDeck(b?.deck);
    if (!v.ok) return NextResponse.json({ error: v.errors[0], errors: v.errors }, { status: 400 });
    const deps = { ImageResponse: ImageResponse as never, resolve: catalogueResolver(products) };
    if (b?.format === "zip") {
      const files: { name: string; data: Buffer }[] = [];
      for (let i = 0; i < v.deck.slides.length; i++) files.push({ name: `slide-${String(i + 1).padStart(2, "0")}.png`, data: await renderSlidePng(v.deck, i, deps) });
      await audit(db, userId, "carousel.export", b.itemId && UUID.test(b.itemId) ? b.itemId : "adhoc", { slides: files.length, size: v.deck.size });
      return new NextResponse(new Uint8Array(zipStore(files)), { headers: { "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="carousel.zip"' } });
    }
    const i = Number.isInteger(b?.slide) ? (b!.slide as number) : 0;
    if (i < 0 || i >= v.deck.slides.length) return bad("Unknown slide.");
    return new NextResponse(new Uint8Array(await renderSlidePng(v.deck, i, deps)), { headers: { "Content-Type": "image/png" } });
  });
}
