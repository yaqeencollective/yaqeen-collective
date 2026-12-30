/* Community growth artwork: cream and gold with black type, Inter with its optical-size axis, hairline frame, soft grain. Arabic is typeset (Amiri), never generated.
   Feed 1080x1350, Story 1080x1920. Run: node scripts/render-join.cjs, scripts/render-draw.cjs */
const fs = require("fs"), { chromium } = require("playwright");
const b64 = (f) => fs.readFileSync(f).toString("base64");
const inter = b64("node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2");
const amiri = b64("node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff2");
const mark = "data:image/png;base64," + b64("public/brand/mark-email-dark.png");
const grain = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='300' height='300' filter='url(#n)'/></svg>`);
const BASE = `@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter});font-weight:100 900}@font-face{font-family:Amiri;src:url(data:font/woff2;base64,${amiri})}*{margin:0;box-sizing:border-box}
body{position:relative;overflow:hidden;font-family:Inter,-apple-system,sans-serif;font-optical-sizing:auto;color:#0D0D0D;-webkit-font-smoothing:antialiased;font-feature-settings:"ss01","cv11","calt";background:radial-gradient(120% 80% at 85% 0%,#F6EEDB 0%,#EADFC4 38%,#D8C59B 100%)}
body:before{content:"";position:absolute;inset:0;background:url("${grain}");opacity:.09;mix-blend-mode:multiply}
body:after{content:"";position:absolute;inset:34px;border:1px solid rgba(13,13,13,.16);border-radius:6px;pointer-events:none}
.top{position:absolute;left:96px;right:96px;top:84px;display:flex;justify-content:space-between;align-items:center}.top img{height:92px}.top span{font-size:20px;letter-spacing:.34em;text-transform:uppercase;color:#4d4331;font-weight:500}
.k{display:flex;align-items:center;gap:22px;font-size:21px;letter-spacing:.34em;text-transform:uppercase;color:#6b5528;font-weight:600}.k:before{content:"";width:56px;height:2px;background:#6b5528}
.h{font-weight:620;letter-spacing:-.052em;line-height:.93;color:#0D0D0D;text-wrap:balance}.s{font-size:38px;line-height:1.38;color:#2a251b;margin-top:44px;letter-spacing:-.012em;font-weight:400;max-width:800px;text-wrap:pretty}
.pill{display:inline-flex;align-items:center;gap:16px;height:84px;padding:0 48px;border-radius:999px;background:#0D0D0D;color:#F3EAD3;font-size:28px;font-weight:560;margin-top:60px;letter-spacing:-.01em}
.dots{position:absolute;left:96px;display:flex;gap:12px}.dots i{width:12px;height:12px;border-radius:50%;background:rgba(13,13,13,.2)}.dots i.on{background:#0D0D0D;width:36px;border-radius:6px}
.foot{position:absolute;left:96px;right:96px;display:flex;justify-content:space-between;align-items:center;font-size:20px;letter-spacing:.2em;text-transform:uppercase;color:#4d4331}
.ghost{position:absolute;right:70px;font-size:300px;font-weight:700;letter-spacing:-.08em;color:rgba(107,85,40,.11);line-height:1}
.rule{height:1px;background:rgba(13,13,13,.22);margin:0}.r{font-size:50px;font-weight:560;letter-spacing:-.035em;color:#0D0D0D;padding:36px 0}.r small{display:block;font-size:30px;font-weight:400;color:#3c3526;margin-top:10px;letter-spacing:-.01em}
.rc .r{padding:24px 0;font-size:44px}.rc .r small{font-size:27px;margin-top:6px}
.ar{font-family:Amiri,serif;direction:rtl;color:#0D0D0D;text-wrap:balance}
.top:after{content:"";position:absolute;left:0;right:0;bottom:-40px;height:1px;background:rgba(13,13,13,.2)}.foot:before{content:"";position:absolute;left:0;right:0;top:-28px;height:1px;background:rgba(13,13,13,.2)}
.no{font-variant-numeric:tabular-nums}`;
const top = (l) => `<div class=top><img src="${mark}"><span>${l || "Yaqeen Collective"}</span></div>`;
const foot = (bottom, l, r) => `<div class=foot style="bottom:${bottom}px"><span>${l}</span><span>${r}</span></div>`;
const row = (t, sm) => `<div class=rule></div><div class=r>${t}<small>${sm}</small></div>`;
module.exports = { fs, chromium, BASE, top, foot, row, mark };
