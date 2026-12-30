/* Every WhatsApp card from data/whatsapp-plan.json in the flat style (scripts/lib/cream.cjs), with the three colourways rotated (black, ivory, charcoal) so a run of posts is never identical.
   Photographic cards (dir "E") are rendered by render-community-assets.cjs. Arabic is set only when it has no Quranic annotation marks, which the system font lacks; otherwise the card
   carries English and the Arabic is in the post text. Run: node scripts/render-cards.cjs */
const { fs, chromium, top, foot, shot, surahCite } = require("./lib/cream.cjs");
const plan = JSON.parse(fs.readFileSync("data/whatsapp-plan.json", "utf8"));
const risky = /[\u06D6-\u06ED\u08D3-\u08FF\u06DD]/;
const esc = (s) => s.replace(/\s*\(ﷺ\)/g, " ﷺ").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const nice = (k, c) => (k.startsWith("card-jumuah") ? "Jumu'ah" : /JUMU'AH REMINDER/i.test(c.label) ? "Reminder" : c.label.charAt(0) + c.label.slice(1).toLowerCase());
(async () => { const b = await chromium.launch(); const out = "public/media/community"; let n = 0;
  for (const [k, c] of Object.entries(plan.cards)) { if (c.dir === "E") continue;
    const ar = c.arabic && c.arabic.length < 120 && !risky.test(c.arabic) ? c.arabic : "";
    const theme = ["", "<!--light-->", "<!--stone-->"][n++ % 3]; const kick = nice(k, c);
    const size = c.headline.length > 90 ? 66 : c.headline.length > 60 ? 78 : c.headline.length > 30 ? 92 : 112;
    const html = `${theme}${top()}<div style="position:absolute;left:96px;right:96px;top:300px"><div class=k>${k.startsWith("card-jumuah") ? "Every Friday" : kick}</div>${ar ? `<div class=ar style="font-size:74px;line-height:1.8;margin-top:52px;text-align:right">${esc(ar)}</div>` : ""}<div class=h style="font-size:${size}px;margin-top:${ar ? 46 : 60}px">${esc(c.headline)}</div></div>${foot(70, esc(surahCite(c.source || "Yaqeen Collective")), "")}`;
    await shot(b, out, k, 1350, html); }
  await b.close(); console.log("rendered", n); })();
