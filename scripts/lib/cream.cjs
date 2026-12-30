/* Community growth artwork: flat black, flat cream and one flat gold. No gradients, glows, grain, frames or shadows; type and hairline rules only. Inter with its optical-size axis. Arabic is typeset (Amiri), never generated.
   A card is light when its html contains <!--light-->.
   Feed 1080x1350, Story 1080x1920. Run: node scripts/render-join.cjs, scripts/render-draw.cjs */
const fs = require("fs"), { chromium } = require("playwright");
const b64 = (f) => fs.readFileSync(f).toString("base64");
const inter = b64("node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2");
const amiri = b64("node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff2");
const markGold = "data:image/png;base64," + b64("public/brand/mark-email-gold.png");
const markDark = "data:image/png;base64," + b64("public/brand/mark-email-dark.png");
const mark = markGold;
const BASE = `@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter});font-weight:100 900}@font-face{font-family:Sal;src:url(data:font/woff2;base64,${amiri});unicode-range:U+FDFA;size-adjust:125%}@font-face{font-family:Amiri;src:url(data:font/woff2;base64,${amiri})}*{margin:0;box-sizing:border-box}
body{position:relative;overflow:hidden;font-family:Inter,Sal,-apple-system,sans-serif;font-optical-sizing:auto;color:#EFE6D2;-webkit-font-smoothing:antialiased;background:#0B0A09}
.m-l{display:none}body.light .m-d{display:none}body.light .m-l{display:block}
body.light{background:#EDE3CC;color:#0D0D0D}
body.stone{background:#242320}body.stone .k,body.stone .h em{color:#D3B56D}
.top{position:absolute;left:96px;right:96px;top:84px;display:flex;justify-content:space-between;align-items:center}.top img{height:84px}.top span{font-size:24px;letter-spacing:-.005em;color:#a99c7b;font-weight:500}body.light .top span{color:#5b5240}
.k{font-size:32px;letter-spacing:-.005em;color:#C2A15B;font-weight:600}body.light .k{color:#7a5c22}
.h{font-weight:600;letter-spacing:-.055em;line-height:.96;color:#F1E8D3;text-wrap:balance}.h em{font-style:normal;color:#C2A15B}body.light .h{color:#0D0D0D}body.light .h em{color:#7a5c22}
.s{font-size:36px;line-height:1.42;color:#b3a88f;margin-top:44px;letter-spacing:-.01em;font-weight:400;max-width:780px;text-wrap:pretty}body.light .s{color:#3c3526}
.pill{display:inline-flex;align-items:center;height:80px;padding:0 48px;border-radius:999px;background:#EFE6D2;color:#0B0A09;font-size:27px;font-weight:560;margin-top:60px;letter-spacing:-.01em}body.light .pill{background:#0B0A09;color:#EFE6D2}
.dots{position:absolute;left:96px;display:flex;gap:12px}.dots i{width:10px;height:10px;border-radius:50%;background:rgba(239,230,210,.25)}.dots i.on{background:#C2A15B}body.light .dots i{background:rgba(13,13,13,.2)}body.light .dots i.on{background:#0D0D0D}
.foot{position:absolute;left:96px;right:96px;display:flex;justify-content:space-between;align-items:center;font-size:22px;letter-spacing:0;color:#8f8468}body.light .foot{color:#5b5240}
.rule{height:1px;background:rgba(239,230,210,.2);margin:0}body.light .rule{background:rgba(13,13,13,.25)}
.r{font-size:48px;font-weight:540;letter-spacing:-.035em;color:#F1E8D3;padding:34px 0}.r small{display:block;font-size:29px;font-weight:400;color:#a99c7b;margin-top:10px;letter-spacing:-.01em}body.light .r{color:#0D0D0D}body.light .r small{color:#4a4333}
.rc .r{padding:24px 0;font-size:43px}.rc .r small{font-size:27px;margin-top:6px}
.ar{font-family:'Noto Naskh Arabic','DejaVu Sans',serif;direction:rtl;color:#F1E8D3;text-wrap:balance}body.light .ar{color:#0D0D0D}
.top:after{content:"";position:absolute;left:0;right:0;bottom:-40px;height:1px;background:rgba(239,230,210,.2)}.foot:before{content:"";position:absolute;left:0;right:0;top:-28px;height:1px;background:rgba(239,230,210,.2)}body.light .top:after,body.light .foot:before{background:rgba(13,13,13,.25)}
.no{font-variant-numeric:tabular-nums}`;
/** Gives the last line of every headline the gold foil, the way a printed foil highlight would be used. */
const foil = (html) => html.replace(/(<div class=h[^>]*>)([^<]*(?:<br>[^<]*)+)(<\/div>)/g, (m, a, b, c) => { const i = b.lastIndexOf("<br>"); return `${a}${b.slice(0, i + 4)}<em>${b.slice(i + 4)}</em>${c}`; });
const top = (l) => `<div class=top><span style="display:contents"><img class=m-d src="${markGold}"><img class=m-l src="${markDark}"></span><span>${l || "Yaqeen Collective"}</span></div>`;
/** Adds the Arabic name of the Surah after any "Surah Name 94:5" in a footer: Surah Ash-Sharh 94:5 · سورة الشرح */
const withArabic = (t) => t.replace(/Surah [A-Za-z'’\- ]+? (\d+):(\d+(?:-\d+)?)/, (m, c) => SURAHS[c]?.ar ? `${m} · <span style="font-family:'Noto Naskh Arabic','DejaVu Sans',serif;font-size:1.25em;direction:rtl;unicode-bidi:isolate">سورة ${SURAHS[c].ar}</span>` : m);
const foot = (bottom, l, r) => `<div class=foot style="bottom:${bottom}px"><span>${withArabic(l)}</span><span>${r}</span></div>`;
const row = (t, sm) => `<div class=rule></div><div class=r>${t}<small>${sm}</small></div>`;
/** Screenshot helper shared by the render scripts: applies the light theme when the html asks for it. */
const shot = async (b, out, name, h, html) => { const p = await b.newPage({ viewport: { width: 1080, height: h } }); await p.setContent(`<!doctype html><meta charset=utf-8><style>${BASE}body{width:1080px;height:${h}px}</style>${foil(html)}`); if (html.includes("<!--light-->")) await p.evaluate(() => document.body.classList.add("light")); if (html.includes("<!--stone-->")) await p.evaluate(() => document.body.classList.add("stone")); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}.png` }); await p.close(); };
/** "Qur'an 13:28" or "Surah As-Sajdah 32:24, Sahih International" -> "Surah Ar-Ra'd 13:28" (surah name, then surah number and ayah). Hadith references pass through unchanged. */
const SURAHS = JSON.parse(fs.readFileSync("data/surahs.json", "utf8"));
const surahCite = (ref) => ref.replace(/(?:Surah [A-Za-z'’\- ]+ |Qur'an )(\d+):(\d+(?:-\d+)?)/, (m, c, v) => `Surah ${SURAHS[c].name} ${c}:${v}`);
module.exports = { surahCite, fs, chromium, BASE, top, foot, row, mark, foil, shot };
