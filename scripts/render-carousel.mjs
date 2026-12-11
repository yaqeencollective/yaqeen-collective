#!/usr/bin/env node
/**
 * Renders a carousel deck (JSON) to PNG files and a ZIP. Local, free and offline: no model, no network.
 *   node --experimental-strip-types scripts/render-carousel.mjs docs/samples/carousel-al-mukallah.json out/carousel
 * The deck format is src/lib/carousel/spec.ts. Images must be your own product photographs (photo:<handle>:<n> or /media/...).
 */
import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og.js";
const { validateDeck } = await import("../src/lib/carousel/spec.ts");
const { renderSlidePng, catalogueResolver, zipStore } = await import("../src/lib/carousel/render.ts");
const [, , input, outDir = "out/carousel"] = process.argv;
if (!input) { console.error("Usage: render-carousel.mjs <deck.json> [outDir]"); process.exit(1); }
const v = validateDeck(JSON.parse(fs.readFileSync(input, "utf8")));
if (!v.ok) { console.error("The deck has problems:\n- " + v.errors.join("\n- ")); process.exit(2); }
const cat = JSON.parse(fs.readFileSync("data/catalogue.json", "utf8")); const products = cat.products ?? cat;
fs.mkdirSync(outDir, { recursive: true });
const files = [];
for (let i = 0; i < v.deck.slides.length; i++) {
  const png = await renderSlidePng(v.deck, i, { ImageResponse, resolve: catalogueResolver(products) });
  const name = `slide-${String(i + 1).padStart(2, "0")}.png`; fs.writeFileSync(path.join(outDir, name), png); files.push({ name, data: png });
  console.log(name, png.length, "bytes");
}
fs.writeFileSync(path.join(outDir, "carousel.zip"), zipStore(files));
console.log(`Wrote ${files.length} slides and carousel.zip to ${outDir}`);
