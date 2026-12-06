import { getProducts } from "@/lib/commerce";
import { isUpcomingProduct, variantAvailability } from "@/lib/availability";
import { SITE_URL, absolute, productTitle } from "@/lib/seo";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Google Merchant Center product feed (RSS 2.0 + g: namespace), one item per variant, generated from the live catalogue.
 * Prepared, not submitted: the owner adds this URL in Merchant Center when ready. Availability reflects real stock.
 * Deliberately NOT included until the owner confirms them: shipping rates and returns (provisional), GTIN/MPN (none exist, so
 * identifier_exists=no), Google product category. Image links are absolute (the catalogue serves its own /media/products/ copies).
 */
export async function GET() {
  // Upcoming products (coming soon, or purchasing not switched on) are never advertised.
  const products = (await getProducts()).filter((p) => !isUpcomingProduct(p));
  const items = products.flatMap((p) =>
    p.variants.map((v) => {
      const img = v.image?.url ?? p.images[0]?.url;
      return `<item>
<g:id>${esc(v.id)}</g:id>
<g:item_group_id>${esc(p.handle)}</g:item_group_id>
<title>${esc(p.variants.length > 1 ? `${productTitle(p)}, ${v.title}` : productTitle(p))}</title>
<description>${esc(p.summary)}</description>
<link>${SITE_URL}/products/${esc(p.handle)}</link>
${img ? `<g:image_link>${esc(absolute(img))}</g:image_link>` : ""}
<g:availability>${({ in_stock: "in_stock", low_stock: "in_stock", sold_out: "out_of_stock", preorder: "preorder", coming_soon: "out_of_stock", launching_soon: "out_of_stock" } as const)[variantAvailability(p, v).state]}</g:availability>
<g:price>${Number(v.price.amount).toFixed(2)} ${v.price.currencyCode}</g:price>
<g:brand>Yaqeen Collective</g:brand>
<g:condition>new</g:condition>
<g:identifier_exists>no</g:identifier_exists>${p.specs.Colour ? `\n<g:color>${esc(p.specs.Colour)}</g:color>` : ""}${p.specs.Material ? `\n<g:material>${esc(p.specs.Material)}</g:material>` : ""}
<g:product_type>${esc(p.type)}</g:product_type>
</item>`;
    }),
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>
<title>Yaqeen Collective</title><link>${SITE_URL}</link><description>Yaqeen Collective product feed</description>
${items.join("\n")}
</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, s-maxage=3600" } });
}
