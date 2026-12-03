import { getProducts } from "@/lib/commerce";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Google Merchant Center product feed (RSS 2.0 + g: namespace), one item per variant, generated from the live catalogue.
 * Prepared, not submitted: the owner adds this URL in Merchant Center when ready. Availability reflects real stock.
 */
export async function GET() {
  const products = await getProducts();
  const items = products.flatMap((p) =>
    p.variants.map((v) => {
      const img = v.image?.url ?? p.images[0]?.url;
      return `<item>
<g:id>${esc(v.id)}</g:id>
<g:item_group_id>${esc(p.handle)}</g:item_group_id>
<title>${esc(p.variants.length > 1 ? `${p.title} — ${v.title}` : p.title)}</title>
<description>${esc(p.summary)}</description>
<link>${SITE_URL}/products/${esc(p.handle)}</link>
${img ? `<g:image_link>${esc(img)}</g:image_link>` : ""}
<g:availability>${v.availableForSale ? "in_stock" : "out_of_stock"}</g:availability>
<g:price>${Number(v.price.amount).toFixed(2)} ${v.price.currencyCode}</g:price>
<g:brand>Yaqeen Collective</g:brand>
<g:condition>new</g:condition>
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
