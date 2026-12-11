#!/usr/bin/env node
/**
 * Programmatic carousel renderer (zero cost, no new dependency).
 * Renders an approved carousel concept to 1080x1350 PNG slides using the Yaqeen look: black, white type, Inter, the Arabic mark,
 * gold as a whisper (a hairline only). Uses Playwright, which is already used for the browser tests.
 *
 *   node scripts/render-carousel.mjs --spec content/sample-carousel.json --out /tmp/carousel
 *
 * Spec: { "slides": [ { "kind": "cover|photo|text|close", "headline": "...", "body": "...", "photo": "<file in public/media/products>" } ] }
 * Honesty rules (enforced): photos must be genuine files in public/media/products (nothing external, nothing generated);
 * slide text must not contain a price, an exclamation mark, an emoji or a dash used as punctuation.
 */
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, join, basename } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : undefined; };
const specPath = arg("spec"); const out = resolve(arg("out") ?? "carousel-out");
if (!specPath) { console.error("Usage: node scripts/render-carousel.mjs --spec <file.json> --out <dir>"); process.exit(2); }

const root = resolve(new URL("..", import.meta.url).pathname);
const spec = JSON.parse(readFileSync(resolve(specPath), "utf8"));
const BAD = /!|[—–]|\p{Extended_Pictographic}|[£$€]/u;
const esc = (s = "") => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Framed product posters (photographs with lettering baked in) are never cropped: they may only appear on a "photo" slide.
const framed = new Map(JSON.parse(readFileSync(join(root, "data/catalogue.json"), "utf8")).products.flatMap((p) => (p.images ?? []).map((im) => [im.file, Boolean(im.framed)])));
for (const [i, s] of spec.slides.entries()) {
  if (s.kind === "cover" && s.photo && framed.get(s.photo)) { console.error(`Slide ${i + 1}: this photograph is a framed poster and would be cropped. Use kind "photo" for it, or a cover without a photo.`); process.exit(1); }
  if (BAD.test(`${s.headline ?? ""} ${s.body ?? ""}`)) { console.error(`Slide ${i + 1}: text breaks the style rules (price, exclamation, emoji or dash).`); process.exit(1); }
  if (s.photo && (basename(s.photo) !== s.photo || !existsSync(join(root, "public/media/products", s.photo)))) { console.error(`Slide ${i + 1}: photo must be an existing file in public/media/products.`); process.exit(1); }
}

const dataUri = (file) => `data:image/jpeg;base64,${readFileSync(join(root, "public/media/products", file)).toString("base64")}`;
const mark = `data:image/svg+xml;base64,${readFileSync(join(root, "public/brand/mark.svg")).toString("base64")}`;
const total = spec.slides.length;

const css = `
*{box-sizing:border-box;margin:0}html,body{width:1080px;height:1350px;background:#000;color:#fff;font-family:Inter,"Inter Display",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.s{position:relative;width:1080px;height:1350px;overflow:hidden;padding:88px 88px 96px;display:flex;flex-direction:column}
.top{display:flex;justify-content:space-between;align-items:center;height:56px}
.mark{height:52px;width:52px;background:#fff;-webkit-mask:url(${mark}) center/contain no-repeat;mask:url(${mark}) center/contain no-repeat}
.n{font-size:26px;letter-spacing:.06em;color:rgba(255,255,255,.56);font-feature-settings:"tnum"}
.rule{height:1px;background:#c5ac80;width:72px;margin:0 0 40px}
h1{font-weight:650;letter-spacing:-.035em;line-height:1.02;font-size:112px}
h2{font-weight:600;letter-spacing:-.03em;line-height:1.06;font-size:84px}
p{font-size:38px;line-height:1.45;color:rgba(255,255,255,.74);margin-top:36px;max-width:820px}
.grow{flex:1;display:flex;flex-direction:column;justify-content:flex-end}
.photo{position:absolute;inset:0;background-size:cover;background-position:center}
.photo::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,0) 28%,rgba(0,0,0,0) 52%,rgba(0,0,0,.82) 100%)}
.s>*:not(.photo){position:relative;z-index:1}
.framed .box{flex:1;margin:40px -88px 0;background-size:cover;background-position:center}
.foot{margin-top:40px;font-size:28px;color:rgba(255,255,255,.56)}
`;

function slide(s, i) {
  const n = `<span class="n">${i + 1} / ${total}</span>`;
  const top = `<div class="top"><div class="mark"></div>${n}</div>`;
  if (s.kind === "cover") return `<div class="s">${s.photo ? `<div class="photo" style="background-image:url(${dataUri(s.photo)})"></div>` : ""}${top}<div class="grow"><div class="rule"></div><h1>${esc(s.headline)}</h1>${s.body ? `<p>${esc(s.body)}</p>` : ""}</div></div>`;
  if (s.kind === "photo") return `<div class="s framed">${top}<div><div class="rule" style="margin-top:36px"></div><h2>${esc(s.headline)}</h2></div><div class="box" style="background-image:url(${dataUri(s.photo)})"></div>${s.body ? `<div class="foot">${esc(s.body)}</div>` : ""}</div>`;
  if (s.kind === "close") return `<div class="s">${top}<div class="grow" style="justify-content:center"><div class="rule"></div><h1>${esc(s.headline)}</h1>${s.body ? `<p>${esc(s.body)}</p>` : ""}</div></div>`;
  return `<div class="s">${top}<div class="grow" style="justify-content:center"><div class="rule"></div><h2>${esc(s.headline)}</h2>${s.body ? `<p>${esc(s.body)}</p>` : ""}</div></div>`;
}

const { chromium } = require("playwright");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  for (const [i, s] of spec.slides.entries()) {
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style>${slide(s, i)}`);
    await page.evaluate(() => document.fonts.ready);
    const file = join(out, `slide-${String(i + 1).padStart(2, "0")}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
} finally { await browser.close(); }
