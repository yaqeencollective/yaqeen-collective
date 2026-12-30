/* The invite card to send with the Channel link on WhatsApp and Instagram: shows what the Channel looks like. Flat black, cream and gold. Run: node scripts/render-share.cjs */
const { fs, chromium, top, foot, shot } = require("./lib/cream.cjs");
const img = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
const thumbs = ["public/media/community/card-jumuah-angels.png", "public/media/community/daily/04.png", "public/media/community/series/yaqeen-4.png"].map(img);
const html = `${top("Yaqeen Collective")}<div style="position:absolute;left:96px;right:96px;top:290px"><div class=k>The Yaqeen Channel</div><div class=h style="font-size:108px;margin-top:30px">Reminders<br>worth keeping.</div><div class=s style="font-size:34px;margin-top:34px">Jumu'ah every Friday. A thought every day. New releases first. Free.</div></div>
<div style="position:absolute;left:96px;right:96px;top:860px;display:grid;grid-template-columns:repeat(3,1fr);gap:22px">${thumbs.map((t) => `<img src="${t}" style="width:100%;border:1px solid rgba(239,230,210,.22);display:block">`).join("")}</div>
<div class=foot style="bottom:70px"><span>Yaqeen Collective</span><span>Follow the Channel</span></div>`;
(async () => { const b = await chromium.launch(); await shot(b, "public/media/community", "share-invite", 1350, html); await b.close(); console.log("done"); })();
