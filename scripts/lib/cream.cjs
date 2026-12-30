/* Community growth artwork: black, brushed-gold foil and cream. Inter (optical size axis), gold hairline frame, fine grain, cream plates for lists. Arabic is typeset (Amiri), never generated.
   Feed 1080x1350, Story 1080x1920. Run: node scripts/render-join.cjs, scripts/render-draw.cjs */
const fs = require("fs"), { chromium } = require("playwright");
const b64 = (f) => fs.readFileSync(f).toString("base64");
const inter = b64("node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2");
const amiri = b64("node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff2");
const mark = "data:image/png;base64," + b64("public/brand/mark-email-gold.png");
const grain = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='300' height='300' filter='url(#n)'/></svg>`);
const FOIL = "linear-gradient(118deg,#F6E7B8 0%,#D9BC72 28%,#B8954A 52%,#E2C77F 74%,#9C7B3B 100%)";
const BASE = `@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter});font-weight:100 900}@font-face{font-family:Amiri;src:url(data:font/woff2;base64,${amiri})}*{margin:0;box-sizing:border-box}
body{position:relative;overflow:hidden;font-family:Inter,-apple-system,sans-serif;font-optical-sizing:auto;color:#EFE6D2;-webkit-font-smoothing:antialiased;font-feature-settings:"ss01","cv11","calt";background:radial-gradient(90% 60% at 82% 6%,#2a2216 0%,#14110c 46%,#080706 100%)}
body:before{content:"";position:absolute;inset:0;background:url("${grain}");opacity:.07;mix-blend-mode:screen}
body:after{content:"";position:absolute;inset:34px;border:1px solid transparent;border-radius:6px;background:${FOIL} border-box;-webkit-mask:linear-gradient(#000 0 0) padding-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;opacity:.55;pointer-events:none}
.top{position:absolute;left:96px;right:96px;top:84px;display:flex;justify-content:space-between;align-items:center}.top img{height:92px}.top span{font-size:20px;letter-spacing:.34em;text-transform:uppercase;color:#bdae88;font-weight:500}
.k{display:flex;align-items:center;gap:22px;font-size:21px;letter-spacing:.34em;text-transform:uppercase;color:#D3B56D;font-weight:600}.k:before{content:"";width:56px;height:2px;background:${FOIL}}
.h{font-weight:600;letter-spacing:-.05em;line-height:.94;color:#F3EBD8;text-wrap:balance}.h em{font-style:normal;background:${FOIL};-webkit-background-clip:text;background-clip:text;color:transparent;padding-right:.04em}
.s{font-size:38px;line-height:1.4;color:#bfb49a;margin-top:44px;letter-spacing:-.012em;font-weight:400;max-width:800px;text-wrap:pretty}
.pill{display:inline-flex;align-items:center;gap:16px;height:84px;padding:0 50px;border-radius:999px;background:${FOIL};color:#14110c;font-size:28px;font-weight:600;margin-top:60px;letter-spacing:-.01em}
.dots{position:absolute;left:96px;display:flex;gap:12px}.dots i{width:12px;height:12px;border-radius:50%;background:rgba(211,181,109,.28)}.dots i.on{background:${FOIL};width:36px;border-radius:6px}
.foot{position:absolute;left:96px;right:96px;display:flex;justify-content:space-between;align-items:center;font-size:20px;letter-spacing:.2em;text-transform:uppercase;color:#a99c7b}
.rule{height:1px;background:rgba(211,181,109,.28);margin:0}.r{font-size:50px;font-weight:560;letter-spacing:-.035em;color:#F3EBD8;padding:36px 0}.r small{display:block;font-size:30px;font-weight:400;color:#a99c7b;margin-top:10px;letter-spacing:-.01em}
.rc .r{padding:24px 0;font-size:44px}.rc .r small{font-size:27px;margin-top:6px}
.plate{background:linear-gradient(160deg,#F6EFDC 0%,#E9DCB8 100%);border-radius:6px;padding:10px 48px;box-shadow:0 30px 80px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,255,255,.4)}.plate .rule:first-child,.plate .rule:last-child{display:none}.plate .rule{background:rgba(13,13,13,.18)}.plate .r{color:#0D0D0D}.plate .r small{color:#4a4333}
.ar{font-family:Amiri,serif;direction:rtl;color:#F3EBD8;text-wrap:balance}
.top:after{content:"";position:absolute;left:0;right:0;bottom:-40px;height:1px;background:rgba(211,181,109,.3)}.foot:before{content:"";position:absolute;left:0;right:0;top:-28px;height:1px;background:rgba(211,181,109,.3)}
.no{font-variant-numeric:tabular-nums}`;
/** Gives the last line of every headline the gold foil, the way a printed foil highlight would be used. */
const foil = (html) => html.replace(/(<div class=h[^>]*>)([^<]*(?:<br>[^<]*)+)(<\/div>)/g, (m, a, b, c) => { const i = b.lastIndexOf("<br>"); return `${a}${b.slice(0, i + 4)}<em>${b.slice(i + 4)}</em>${c}`; });
const top = (l) => `<div class=top><img src="${mark}"><span>${l || "Yaqeen Collective"}</span></div>`;
const foot = (bottom, l, r) => `<div class=foot style="bottom:${bottom}px"><span>${l}</span><span>${r}</span></div>`;
const row = (t, sm) => `<div class=rule></div><div class=r>${t}<small>${sm}</small></div>`;
module.exports = { fs, chromium, BASE, top, foot, row, mark, foil };
