/* Winter pre-order Instagram set (Refined Heritage, Apple/Revolut-clean). One angle per post: hood, front panel, cuff, hem, three colours, pre-order.
   Feed 1080x1350 and Story 1080x1920 of each. Every image carries the disclosure while only design visualisations exist. Run: node scripts/render-winter-ig.cjs */
const fs = require("fs"), { chromium } = require("playwright");
const b64 = (f) => fs.readFileSync(f).toString("base64");
const inter = b64("node_modules/@fontsource-variable/inter/files/inter-latin-standard-normal.woff2");
const mark = "data:image/png;base64," + b64("public/brand/mark-email-gold.png");
const im = (n) => "data:image/webp;base64," + b64(`public/media/winter-drop/${n}.webp`);
const DISC = "Design visualisation. Final photography to follow.";
const BASE = `@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter});font-weight:100 900}*{margin:0;box-sizing:border-box}body{position:relative;overflow:hidden;font-family:Inter,-apple-system,sans-serif;color:#F5F1E8;background:#000;-webkit-font-smoothing:antialiased}
.p{position:absolute;inset:0;background-size:cover}.v{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,0) 22%,rgba(0,0,0,0) 46%,rgba(0,0,0,.88) 100%)}
.top{position:absolute;left:72px;right:72px;top:64px;display:flex;justify-content:space-between;align-items:center;font-size:21px;letter-spacing:.28em;text-transform:uppercase;color:#F5F1E8}.top img{height:84px}.top .n{color:#cfc7b4;letter-spacing:.2em}
.h{font-weight:600;letter-spacing:-.055em;line-height:.95}.sub{font-size:36px;line-height:1.3;color:#E3DBC8;margin-top:26px;letter-spacing:-.01em}
.pill{display:inline-flex;align-items:center;height:76px;padding:0 40px;border-radius:999px;background:#F5F1E8;color:#0D0D0D;font-size:28px;font-weight:600;letter-spacing:-.01em}
.d{position:absolute;left:72px;font-size:19px;color:#a9a291;letter-spacing:.01em}.dots{display:flex;gap:10px}.dots i{width:10px;height:10px;border-radius:50%;background:rgba(245,241,232,.3)}.dots i.on{background:#F5F1E8}`;
const posts = [
  { k: "1-hood", n: "01", label: "The hood", head: "Pointed.<br>Deep.<br>Made for winter.", img: "black-hood", pos: "50% 30%" },
  { k: "2-panel", n: "02", label: "The front panel", head: "Embroidered<br>detail, front<br>and centre.", img: "navy-placket", pos: "50% 40%" },
  { k: "3-cuff", n: "03", label: "The cuff", head: "Detail you<br>notice up close.", img: "grey-cuff", pos: "50% 50%" },
  { k: "4-hem", n: "04", label: "The hem", head: "A clean finish,<br>all the way down.", img: "black-hem", pos: "50% 55%" },
  { k: "5-colours", n: "05", label: "Three colours", head: "Black.<br>Navy Blue.<br>Grey.", triple: ["black-hood", "navy-hood", "grey-hood"] },
  { k: "6-preorder", n: "06", label: "Pre-order", head: "£54.99.", img: null, solid: true },
];
const total = posts.length;
const body = (p, h) => {
  const dots = `<div class=dots>${posts.map((_, i) => `<i class="${i + 1 === Number(p.n) ? "on" : ""}"></i>`).join("")}</div>`;
  const top = `<div class=top><span>The Winter Collection</span><img src="${mark}"></div>`;
  const bottom = h - 230;
  if (p.solid) return `<style>body{background:#0D0D0D}</style>${top}<div style="position:absolute;left:72px;right:72px;top:${h > 1500 ? 520 : 340}px"><div style="font-size:24px;letter-spacing:.28em;color:#d8bd86">PRE-ORDER NOW OPEN</div><div class=h style="font-size:230px;margin-top:34px">${p.head}</div><div class=sub style="font-size:42px;margin-top:44px">Moroccan hooded djellabas.<br>Black, Navy Blue or Grey.<br>Sizes S to XXL.<br>A very limited first batch.</div><div style="margin-top:64px" class=pill>Link in bio</div></div><div style="position:absolute;left:72px;bottom:${h > 1500 ? 200 : 150}px">${dots}</div><div class=d style="bottom:${h > 1500 ? 140 : 90}px">${DISC}</div>`;
  const media = p.triple
    ? `<div style="position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${p.triple.map((t) => `<div style="background:url(${im(t)}) center 20%/cover"></div>`).join("")}</div>`
    : `<div class=p style="background-image:url(${im(p.img)});background-position:${p.pos}"></div>`;
  return `${media}<div class=v></div>${top}<div style="position:absolute;left:72px;right:72px;bottom:${h > 1500 ? 330 : 240}px"><div style="font-size:23px;letter-spacing:.28em;text-transform:uppercase;color:#d8bd86;text-shadow:0 1px 14px rgba(0,0,0,.7)">${p.n} / 0${total} &nbsp; ${p.label}</div><div class=h style="font-size:${h > 1500 ? 112 : 104}px;margin-top:26px">${p.head}</div></div><div style="position:absolute;left:72px;bottom:${h > 1500 ? 200 : 150}px">${dots}</div><div class=d style="bottom:${h > 1500 ? 140 : 90}px">${DISC}</div>`;
};
const channel = (h) => `<style>body{background:#0D0D0D}</style><div style="position:absolute;left:0;right:0;top:${h > 1500 ? 260 : 150}px;text-align:center"><img src="${mark}" style="height:${h > 1500 ? 300 : 230}px"></div><div style="position:absolute;left:84px;right:84px;top:${h > 1500 ? 760 : 520}px"><div style="font-size:23px;letter-spacing:.28em;color:#d8bd86">YAQEEN WHATSAPP CHANNEL</div><div class=h style="font-size:128px;margin-top:30px">You are<br>invited.</div><div class=sub style="font-size:40px;margin-top:44px">Beneficial reminders, new collections first, early access and monthly giveaways.</div><div class=pill style="margin-top:56px">Tap the link to join</div></div>`;
(async () => { const b = await chromium.launch(); const out = "public/media/community/winter-ig"; fs.mkdirSync(out, { recursive: true });
  const shoot = async (name, h, html) => { const p = await b.newPage({ viewport: { width: 1080, height: h } }); await p.setContent(`<!doctype html><meta charset=utf-8><style>${BASE}body{width:1080px;height:${h}px}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${name}.png` }); await p.close(); };
  for (const p of posts) { await shoot(`feed-${p.k}`, 1350, body(p, 1350)); await shoot(`story-${p.k}`, 1920, body(p, 1920)); }
  await shoot("story-channel", 1920, channel(1920)); await shoot("feed-channel", 1350, channel(1350));
  await b.close(); console.log("done"); })();
