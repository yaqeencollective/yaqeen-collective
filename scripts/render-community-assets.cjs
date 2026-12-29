/* Renders the WhatsApp / Instagram community assets (v2, editorial) from data/whatsapp-plan.json.
   Real Arabic mark, Inter, Amiri for Arabic text, authentic product photography (cropped to the cloth, never the baked-in logo), thin architectural arch.
   Run: node scripts/render-community-assets.cjs */
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const plan = JSON.parse(fs.readFileSync("data/whatsapp-plan.json", "utf8"));
const b64 = (f) => fs.readFileSync(f).toString("base64");
const inter = b64("node_modules/@fontsource-variable/inter/files/inter-latin-standard-normal.woff2");
const amiri = b64("node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff2");
const mark = "data:image/png;base64," + b64("public/brand/mark-email-gold.png");
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const photoUrl = (p) => `data:image/jpeg;base64,${b64(p.src)}`;
const arch = (w, h, top) => `<svg class=arch width=${w} height=${h} viewBox="0 0 ${w} ${h}" fill=none><path d="M${w * 0.1} ${h * 0.94} V${top + w * 0.4} C${w * 0.1} ${top + w * 0.12} ${w * 0.36} ${top} ${w / 2} ${top - 60} C${w * 0.64} ${top} ${w * 0.9} ${top + w * 0.12} ${w * 0.9} ${top + w * 0.4} V${h * 0.94}" stroke="#2a2a2a" stroke-width=2 /></svg>`;
function page(w, h, c, story) {
  const hlSize = c.headline.length > 70 ? 58 : c.headline.length > 46 ? 68 : c.headline.length > 28 ? 82 : 102;
  const photo = c.photo ? `<div class=photo style="background-image:url(${photoUrl(c.photo)});background-size:${c.photo.size};background-position:${c.photo.pos}"></div><div class=fade></div>` : "";
  const pad = story ? 130 : 84;
  return `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter});font-weight:100 900}
@font-face{font-family:Amiri;src:url(data:font/woff2;base64,${amiri})}
*{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;background:#000;color:#f5f5f5;font-family:Inter,sans-serif;position:relative;overflow:hidden}
.arch{position:absolute;left:0;top:0}.photo{position:absolute;left:0;top:0;width:100%;height:${c.photo ? Math.round(h * 0.56) : 0}px;background-repeat:no-repeat}.fade{position:absolute;left:0;top:${Math.round(h * 0.56) - 360}px;width:100%;height:360px;background:linear-gradient(transparent,#000)}
.wrap{position:absolute;inset:0;padding:${pad}px 90px ${pad}px;display:flex;flex-direction:column;align-items:center;text-align:center}
.mark{height:${story ? 120 : 96}px;opacity:.95}.body{margin-top:auto;display:flex;flex-direction:column;align-items:center;width:100%}
.label{font-size:24px;letter-spacing:.3em;color:#C9AE78;font-weight:500;margin-bottom:6px}.ar{font-family:Amiri,serif;font-size:${c.arabic && c.arabic.length > 70 ? 50 : 66}px;line-height:1.75;direction:rtl;color:#E9DFC8;margin:48px 0 14px;max-width:740px}
.hl{font-size:${hlSize}px;line-height:1.08;letter-spacing:-.035em;font-weight:600;max-width:880px;margin-top:30px}.sub{font-size:32px;line-height:1.45;color:#B5B5B5;max-width:760px;margin-top:30px}
.src{font-size:25px;color:#9a9a9a;margin-top:38px;letter-spacing:.06em}.note{font-size:22px;color:#6f6f6f;margin-top:14px}.cta{font-size:28px;color:#f5f5f5;letter-spacing:.05em;margin-top:44px}.foot{font-size:20px;color:#5f5f5f;letter-spacing:.32em;margin-top:44px}
</style>${c.photo ? "" : arch(w, h, Math.round(h * 0.26))}${photo}<div class=wrap>${c.photo ? "" : `<img class=mark src="${mark}">`}<div class=body>${c.photo ? `<img class=mark src="${mark}" style="margin-bottom:34px">` : ""}${c.photo ? "" : `<div style="width:56px;height:2px;background:#C9AE78;margin-bottom:34px"></div>`}<div class=label>${esc(c.label)}</div>${c.arabic ? `<div class=ar>${esc(c.arabic)}</div>` : ""}<div class=hl>${esc(c.headline)}</div>${c.sub ? `<div class=sub>${esc(c.sub)}</div>` : ""}${c.source ? `<div class=src>${esc(c.source)}</div>` : ""}${c.note ? `<div class=note>${esc(c.note)}</div>` : ""}${c.cta ? `<div class=cta>${esc(c.cta)}</div>` : ""}<div class=foot>YAQEEN COLLECTIVE</div></div></div>`;
}
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 1 }); const out = "public/media/community"; fs.mkdirSync(out, { recursive: true });
  const jobs = [...Object.entries(plan.cards).map(([k, c]) => [k, c, 1080, 1350, false]), ...Object.entries(plan.stories).map(([k, c]) => [k, c, 1080, k.startsWith("story") ? 1920 : 1350, k.startsWith("story")])];
  for (const [k, c, w, h, story] of jobs) { await p.setViewportSize({ width: w, height: h }); await p.setContent(page(w, h, c, story)); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(out, k + ".png") }); }
  await b.close(); console.log("rendered", jobs.length);
})();
