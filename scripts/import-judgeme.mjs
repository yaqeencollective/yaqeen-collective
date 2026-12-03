#!/usr/bin/env node
/**
 * Import genuine reviews from a Judge.me CSV export into data/reviews.json (verbatim text, first name + initial only).
 *   Judge.me admin → Reviews → Export → CSV, then:  node scripts/import-judgeme.mjs path/to/reviews.csv
 * Reviews are never written or edited by hand. Spam/hidden/rejected rows are skipped; 1–3★ reviews are KEPT.
 */
import { readFileSync, writeFileSync } from "node:fs";
const file = process.argv[2];
if (!file) { console.error("Usage: node scripts/import-judgeme.mjs <export.csv>"); process.exit(1); }
const { reviewsFromJudgeMeCsv } = await import("../src/lib/reviews.ts").catch(() => ({}));
if (!reviewsFromJudgeMeCsv) { console.error("Run with:  npx tsx scripts/import-judgeme.mjs <export.csv>"); process.exit(1); }
const reviews = reviewsFromJudgeMeCsv(readFileSync(file, "utf8"));
writeFileSync(new URL("../data/reviews.json", import.meta.url), JSON.stringify(reviews, null, 2) + "\n");
console.log(`Imported ${reviews.length} reviews → data/reviews.json (${reviews.filter((r) => r.photos.length).length} with photos).`);
