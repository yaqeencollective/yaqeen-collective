/* Jumu'ah reminder cards in the flat black, cream and gold style (see scripts/lib/cream.cjs). The Arabic is not set in the image (the embedded Amiri subset joins letters unreliably); it is always in the post text. Run: node scripts/render-jumuah.cjs */
const { fs, chromium, top, foot, shot } = require("./lib/cream.cjs");
const plan = JSON.parse(fs.readFileSync("data/whatsapp-plan.json", "utf8"));
const risky = /[\u06D6-\u06DD\u06DE-\u06ED\u06E0-\u06E4\u08D3-\u08FF]/;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
(async () => { const b = await chromium.launch(); const out = "public/media/community";
  for (const [k, c] of Object.entries(plan.cards)) { if (!k.startsWith("card-jumuah")) continue;
    const ar = ""; // Arabic stays in the post text: the embedded Amiri subset joins letters unreliably
    const html = `${top(esc(c.label))}<div style="position:absolute;left:96px;right:96px;top:300px"><div class=k>Every Friday</div>${ar ? `<div class=ar style="font-size:92px;line-height:1.7;margin-top:56px;text-align:right">${esc(ar)}</div>` : ""}<div class=h style="font-size:${c.headline.length > 70 ? 78 : 96}px;margin-top:${ar ? 48 : 60}px">${esc(c.headline)}</div></div>${foot(70, esc(c.source || ""), "yaqeencollective.com")}`;
    await shot(b, out, k, 1350, html); }
  await b.close(); console.log("done"); })();
