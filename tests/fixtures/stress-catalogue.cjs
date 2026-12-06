/* Isolated stress-test catalogue (Part 2, Step 16). Takes the shipped catalogue and ADDS clearly synthetic edge-case products and
 * collections ("fx-" handles, "[Stress]" titles). No customer, order or inventory records are involved, and the build that uses it is
 * separate (NEXT_DIST_DIR) and refused on the production deployment. Images are the genuine product photographs already in the repo.
 *
 *   node tests/fixtures/stress-catalogue.cjs /tmp/yaqeen-stress.json
 *   COMMERCE_PROVIDER=fixture COMMERCE_FIXTURE=/tmp/yaqeen-stress.json NEXT_DIST_DIR=.next-stress npx next build
 *   COMMERCE_PROVIDER=fixture COMMERCE_FIXTURE=/tmp/yaqeen-stress.json NEXT_DIST_DIR=.next-stress npx next start -p 3101
 *   E2E_BASE=http://localhost:3101 npm run e2e -- stress
 */
const fs = require("fs");
const path = require("path");

const cat = JSON.parse(fs.readFileSync(path.join(__dirname, "../../data/catalogue.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "../../data/media-manifest.json"), "utf8")).files;
const files = Object.keys(manifest);
const img = (i, role, extra = {}) => { const f = files[i % files.length]; return { file: f, w: manifest[f].width, h: manifest[f].height, role, framed: true, ...extra }; };
let id = 9000000;
const variant = (title, price, ok = true, options = {}) => ({ shopifyId: ++id, title, price, compareAtPrice: null, availableForSale: ok, options });
const LONG = "The quick brown fox jumps over the lazy dog while carrying an exceptionally long product description that keeps going well past what any sensible merchant would write, to prove the layout wraps, clamps and scrolls without breaking. ";

const product = (handle, o) => ({
  shopifyId: ++id, handle, title: o.title, subtitle: o.subtitle, type: o.type || "Shemagh", status: "active", inventorySnapshot: 5,
  summary: o.summary ?? "A synthetic product used only for layout stress testing.", body: o.body ?? "Synthetic body copy for layout stress testing.",
  specs: o.specs ?? { Colour: "Test", Material: "Test fabric" }, highlights: o.highlights ?? ["Synthetic highlight"],
  options: o.options ?? [], variants: o.variants ?? [variant("Default", "19.99")], images: o.images ?? [img(0, "front")], tags: o.tags,
});

const sizes = (ok) => ["54", "56", "58", "60", "62"].map((s, i) => variant(s, "99.00", ok(i), { Size: s }));
const edge = [
  product("fx-long-name", {
    title: "[Stress] The Extraordinarily Long Named Heritage Collection Embroidered Premium Saudi Shemagh With Hand Finished Tassels And Reinforced Edges Edition",
    subtitle: "Pristine Cream With Antique Gold And Deep Emerald Hand Embroidered Borders Limited Run", summary: LONG, body: LONG.repeat(14),
    highlights: Array.from({ length: 14 }, (_, i) => `Highlight number ${i + 1}: ${LONG.slice(0, 90)}`),
    specs: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`Specification ${i + 1}`, LONG.slice(0, 80)])),
    variants: [variant("Default", "9999.99")],
  }),
  product("fx-no-image", { title: "[Stress] No Photograph Thobe", type: "Thobe", images: [], options: ["Size"], variants: sizes(() => true) }),
  product("fx-no-copy", { title: "[Stress] No Copy Kufi", type: "Kufi", summary: "", body: "", highlights: [], specs: {} }),
  product("fx-one-photo", { title: "[Stress] Single Photograph Shemagh", images: [img(1, "front")] }),
  product("fx-many-photos", { title: "[Stress] Many Photographs Shemagh", images: [img(0, "front"), img(1, "back"), img(2, "detail"), img(3, "worn"), img(4, "flat"), img(5, "detail"), img(6, "worn"), img(7, "front"), img(8, "back"), img(9, "detail"), img(10, "worn"), img(11, "flat")] }),
  product("fx-out-of-stock", { title: "[Stress] Sold Out Shemagh", variants: [variant("Default", "24.99", false)] }),
  product("fx-partial-sizes", { title: "[Stress] Some Sizes Unavailable Thobe", type: "Thobe", options: ["Size"], variants: sizes((i) => i % 2 === 0) }),
  product("fx-two-options", { title: "[Stress] Two Options Thobe", type: "Thobe", options: ["Colour", "Size"], variants: ["White", "Black"].flatMap((c, ci) => ["54", "56", "58"].map((s, si) => variant(`${c} / ${s}`, "89.00", !(ci === 1 && si === 2), { Colour: c, Size: s }))) }),
  product("fx-long-price", { title: "[Stress] Very Large Price Thobe", type: "Thobe", variants: [variant("Default", "1234567.89")] }),
];
const large = Array.from({ length: 60 }, (_, i) =>
  product(`fx-large-${String(i + 1).padStart(2, "0")}`, { title: `[Stress] Piece ${String(i + 1).padStart(2, "0")}`, type: ["Shemagh", "Thobe", "Kufi"][i % 3], images: [img(i, "front")], variants: [variant("Default", (14.99 + (i % 9) * 3).toFixed(2), i % 11 !== 0)] }));

cat.products.push(...edge, ...large);
cat.collections.push(
  { handle: "fx-empty", title: "[Stress] Empty Collection", shopifyId: null, products: [] },
  { handle: "fx-large", title: "[Stress] Large Collection", shopifyId: null, products: large.map((p) => p.handle) },
  { handle: "fx-edge", title: "[Stress] Edge Cases", shopifyId: null, products: edge.map((p) => p.handle) },
);
cat.reviews = [
  { id: "fx-r1", name: "Test T.", rating: 5, title: "A review with a very long title that keeps going and going so we can see how headings wrap", body: LONG.repeat(8), date: "2026-01-01", product: "fx-long-name", photos: [], verified: false },
  { id: "fx-r2", name: "Averyveryverylongfirstname Q.", rating: 3, body: "Short.", date: "2026-01-02", product: "fx-long-name", photos: [], verified: false },
];
fs.writeFileSync(process.argv[2] || "/tmp/yaqeen-stress.json", JSON.stringify(cat));
console.log(`fixture written: ${cat.products.length} products, ${cat.collections.length} collections`);
