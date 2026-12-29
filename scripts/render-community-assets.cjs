/* Renders the WhatsApp / Instagram community assets from data/whatsapp-plan.json with the real Arabic mark and Inter. Run: node scripts/render-community-assets.cjs */
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const plan = JSON.parse(fs.readFileSync("data/whatsapp-plan.json", "utf8"));
const font = fs.readFileSync("node_modules/@fontsource-variable/inter/files/inter-latin-standard-normal.woff2").toString("base64");
const mark = "data:image/png;base64," + fs.readFileSync("public/brand/mark-email-gold.png").toString("base64");
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const html = (w, h, c, story) => `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font});font-weight:100 900}
*{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;background:#000;color:#f5f5f5;font-family:Inter,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:${story ? 150 : 96}px 96px ${story ? 170 : 96}px;text-align:center}
.mark{height:${story ? 190 : 150}px}.label{font-size:26px;letter-spacing:.28em;color:#C9AE78;font-weight:500}
.hl{font-size:${c.headline.length > 60 ? 62 : c.headline.length > 34 ? 76 : 96}px;line-height:1.08;letter-spacing:-.03em;font-weight:600;max-width:880px}
.sub{font-size:34px;line-height:1.4;color:#B5B5B5;max-width:780px;margin:36px auto 0}.src{font-size:28px;color:#B5B5B5;margin-top:44px;letter-spacing:.04em}
.rule{width:64px;height:2px;background:#C9AE78;margin:0 auto 44px}.cta{font-size:30px;color:#f5f5f5;letter-spacing:.04em}.foot{font-size:22px;color:#6f6f6f;letter-spacing:.2em}
</style><img class=mark src="${mark}"><div><div class=rule></div><div class=label>${esc(c.label)}</div><div style="height:44px"></div><div class=hl>${esc(c.headline)}</div>${c.sub ? `<div class=sub>${esc(c.sub)}</div>` : ""}${c.source ? `<div class=src>${esc(c.source)}</div>` : ""}</div><div>${c.cta ? `<div class=cta>${esc(c.cta)}</div><div style="height:28px"></div>` : ""}<div class=foot>YAQEEN COLLECTIVE</div></div>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 1 }); const out = "public/media/community"; fs.mkdirSync(out, { recursive: true });
  const jobs = [...Object.entries(plan.cards).map(([k, c]) => [k, c, 1080, 1350, false]), ...Object.entries(plan.stories).map(([k, c]) => [k, c, 1080, k.startsWith("story") ? 1920 : 1350, k.startsWith("story")])];
  for (const [k, c, w, h, story] of jobs) { await p.setViewportSize({ width: w, height: h }); await p.setContent(html(w, h, c, story)); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(out, k + ".png") }); }
  await b.close(); console.log("rendered", jobs.length);
})();
