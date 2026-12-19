/* Step 17 (Part 2) SEO checks against the production build, reading the raw server HTML exactly as a crawler does (no JavaScript, no animation).
 * Run: npm run e2e -- seo      Needs the build on :3100 (E2E_BASE overrides). */
const { BASE, check } = require("./lib.cjs");

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://yaqeencollective.com";
const get = async (p, opts = {}) => fetch(BASE + p, { redirect: "manual", ...opts });
const text = async (p) => (await get(p)).text();
const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
const meta = (h, n) => (h.match(new RegExp(`<meta[^>]+(?:name|property)="${n}"[^>]*content="([^"]*)"`, "i")) || h.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:name|property)="${n}"`, "i")) || [])[1];
const link = (h, rel) => (h.match(new RegExp(`<link[^>]+rel="${rel}"[^>]*href="([^"]*)"`, "i")) || h.match(new RegExp(`<link[^>]+href="([^"]*)"[^>]+rel="${rel}"`, "i")) || [])[1];
const ld = (h) => [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const headings = (h) => [...strip(h).matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));

module.exports = async function seo() {
  const S = "seo";
  const sitemap = await text("/sitemap.xml");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, ""));
  const products = locs.filter((l) => l.startsWith("/products/"));
  const collections = locs.filter((l) => l.startsWith("/collections/"));
  check(S, "sitemap lists products, collections and key pages", products.length >= 14 && collections.length >= 6 && locs.includes("/shop") && locs.includes(""), `${products.length} products, ${collections.length} collections`);
  check(S, "sitemap excludes coming-soon, gift, bag, search and API routes", !locs.some((l) => /^\/(ramadan|gift|cart|search|api|checkout)/.test(l)), locs.filter((l) => /^\/(ramadan|gift|cart|search|api|checkout)/.test(l)).join(","));
  check(S, "sitemap has no duplicates and absolute URLs", new Set(locs).size === locs.length && [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].every((m) => m[1].startsWith("http")));
  const robots = await text("/robots.txt");
  check(S, "robots.txt points at the sitemap and keeps private routes out", /Sitemap: .*\/sitemap\.xml/.test(robots) && /Disallow: \/cart/.test(robots) && /Disallow: \/api\//.test(robots) && !/Disallow: \/\s*$/m.test(robots), robots.replace(/\n/g, " | "));

  const routes = ["/", "/shop", "/pages/about", "/pages/faq", "/pages/contact", "/pages/shipping", "/pages/returns", "/community", "/partnerships", ...collections, ...products];
  const titles = new Map(), descs = new Map();
  for (const r of routes) {
    const res = await get(r);
    const h = await res.text();
    const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1];
    const desc = meta(h, "description");
    const canon = link(h, "canonical");
    const hs = headings(h);
    const noAlt = [...h.matchAll(/<img\b[^>]*>/g)].filter((m) => !/\balt=/.test(m[0])).length;
    const ok = res.status === 200 && title && desc && canon && (hs.filter((x) => x === 1).length === 1) && noAlt === 0 && hs.every((x, i) => i === 0 || x <= hs[i - 1] + 1);
    if (!ok) check(S, `${r} head and structure`, false, JSON.stringify({ status: res.status, title: !!title, desc: !!desc, canon, h1s: hs.filter((x) => x === 1).length, order: hs.join(""), noAlt }));
    if (title) titles.set(title, [...(titles.get(title) || []), r]);
    if (desc) descs.set(desc, [...(descs.get(desc) || []), r]);
    const expectCanon = `${SITE}${r === "/" ? "" : r}`;
    if (canon && canon.replace(/\/$/, "") !== expectCanon.replace(/\/$/, "")) check(S, `${r} canonical`, false, canon);
    if (/<meta[^>]+robots[^>]+noindex/i.test(h)) check(S, `${r} must be indexable`, false, "noindex present");
  }
  const dupT = [...titles].filter(([, v]) => v.length > 1), dupD = [...descs].filter(([, v]) => v.length > 1);
  check(S, `${routes.length} pages: unique titles`, dupT.length === 0, JSON.stringify(dupT));
  check(S, `${routes.length} pages: unique meta descriptions`, dupD.length === 0, JSON.stringify(dupD.map(([k, v]) => v)));
  check(S, `${routes.length} pages: 200, title, description, canonical, one h1, ordered headings, every img has alt`, true);

  // product pages: essentials are in the server HTML (what a crawler sees), structured data is genuine
  const sample = products.slice(0, 14);
  let bad = [];
  for (const r of sample) {
    const h = await text(r);
    const body = strip(h);
    const blocks = ld(h);
    const prod = blocks.find((b) => b["@type"] === "Product"), crumbs = blocks.find((b) => b["@type"] === "BreadcrumbList");
    const h1 = (body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]?.replace(/<[^>]+>/g, "").trim();
    const issues = [];
    if (!prod || !crumbs) issues.push("missing Product/BreadcrumbList");
    if (!h1) issues.push("no h1 text");
    if (!/£\d/.test(body)) issues.push("no price in HTML");
    if (!/<a [^>]*href="\/collections\//.test(body) && !/<a [^>]*href="\/shop"/.test(body)) issues.push("no internal links");
    if (prod && prod.offers) issues.push("offers published while checkout is not live");
    if (prod && (prod.aggregateRating || prod.review)) issues.push("rating published without imported reviews");
    if (prod && !prod.image?.every((i) => /^https?:\/\//.test(i))) issues.push("relative image URLs in JSON-LD");
    if (!meta(h, "og:image") || !meta(h, "og:title")) issues.push("missing Open Graph");
    if (issues.length) bad.push(`${r}: ${issues.join("; ")}`);
  }
  check(S, `${sample.length} product pages: name, price, links, Product + Breadcrumb JSON-LD, no offers/ratings invented, absolute images, Open Graph (server HTML)`, bad.length === 0, bad.join(" | "));

  const home = await text("/");
  const homeLd = ld(home);
  check(S, "home: Organization and WebSite JSON-LD, no address/hours/phone", homeLd.some((b) => b["@type"] === "Organization") && homeLd.some((b) => b["@type"] === "WebSite") && !/address|openingHours|telephone/i.test(JSON.stringify(homeLd)));
  check(S, "home: links to shop, collections and pages in server HTML", /href="\/shop"/.test(home) && /href="\/collections\//.test(home) && /href="\/pages\/about"/.test(home));
  const col = await text(collections[0]);
  const colLd = ld(col);
  check(S, "collection: CollectionPage + BreadcrumbList + product links in server HTML", colLd.some((b) => b["@type"] === "CollectionPage") && colLd.some((b) => b["@type"] === "BreadcrumbList") && (col.match(/href="\/products\//g) || []).length >= 2);

  for (const [r, why] of [["/ramadan", "coming soon"], ["/search?q=thobe", "search results"], ["/cart", "bag"]]) {
    const h = await text(r);
    check(S, `${r} is noindex (${why})`, /<meta[^>]+robots[^>]+noindex/i.test(h));
  }
  const feed = await text("/feeds/google.xml");
  const imgs = [...feed.matchAll(/<g:image_link>([^<]+)<\/g:image_link>/g)].map((m) => m[1]);
  check(S, "Merchant feed: absolute image links, identifier_exists, price, availability, no shipping promised", imgs.length >= 14 && imgs.every((i) => /^https?:\/\//.test(i)) && /<g:identifier_exists>no/.test(feed) && /<g:price>\d+\.\d{2} GBP/.test(feed) && !/<g:shipping>/.test(feed));

  // redirects: permanent, one hop, to a live page
  for (const [from, to] of [
    ["/products/shemagh-ar-rawdah-pristine-white-with-red-cream-embroidery", "/products/ar-rawdah"],
    ["/collections/signature-shemaghs/products/masri-banded-kufi", "/products/masri-banded-kufi-white"],
    ["/collections/shemaghs-1", "/collections/signature-shemaghs"],
    ["/collections/all", "/shop"], ["/pages/abous-us", "/pages/about"], ["/policies/refund-policy", "/pages/returns"], ["/account/login", "/"],
  ]) {
    const res = await get(from);
    const loc = (res.headers.get("location") || "").replace(BASE, "");
    check(S, `redirect ${from}`, res.status === 308 && loc === to, `${res.status} ${loc}`);
    const target = await get(to);
    if (target.status !== 200) check(S, `redirect target ${to} resolves`, false, String(target.status));
  }
};
