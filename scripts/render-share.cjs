/* The invite card to send with the Channel link: three real example posts (a reminder, offers, a new release) so people see what the Channel is. Flat black, cream and gold. Run: node scripts/render-share.cjs */
const { fs, chromium, top, foot, shot } = require("./lib/cream.cjs");
const out = "public/media/community";
const tile = (kick, head, sub, src, mark = "", extra = "") => `${mark}${top(kick)}<div style="position:absolute;left:96px;right:96px;top:300px"><div class=k>${kick}</div><div class=h style="font-size:${head.length > 60 ? 70 : 108}px;margin-top:44px">${head}</div>${extra}${sub ? `<div class=s style="font-size:36px">${sub}</div>` : ""}</div>${foot(70, src, "Follow the Channel")}`;
const AR = `<div style="font-family:'Noto Naskh Arabic','DejaVu Sans',serif;direction:rtl;font-size:92px;line-height:1.7;color:#C2A15B;margin-top:40px;text-align:right">فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا</div>`;
const tiles = {
  "share-tile-reminder": tile("Reminder", "For indeed, with hardship [will be] ease.", "", "Surah Ash-Sharh 94:5, Sahih International", "", AR),
  "share-tile-offers": tile("Offers", "Members<br>hear first.", "Early access and member-only offers, as they come.", "Yaqeen Collective", "<!--light-->"),
  "share-tile-winter": tile("New release", "The Winter<br>Collection.", "Moroccan hooded djellabas. Pre-order is open.", "Yaqeen Collective", "<!--stone-->"),
};
const img = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
(async () => { const b = await chromium.launch();
  for (const [k, h] of Object.entries(tiles)) await shot(b, "public/media/community/share", k.replace("share-", ""), 1350, h);
  const t = ["tile-reminder", "tile-offers", "tile-winter"].map((n) => img(`public/media/community/share/${n}.png`));
  const labels = ["A reminder", "Offers", "New releases"];
  const page = (story) => `${top("Yaqeen Collective")}<div style="position:absolute;left:96px;right:96px;top:${story ? 420 : 290}px"><div class=k>The Yaqeen WhatsApp Channel</div><div class=h style="font-size:${story ? 128 : 108}px;margin-top:30px">Reminders<br>worth keeping.</div><div class=s style="font-size:${story ? 38 : 34}px;margin-top:30px">A reminder, member offers and new releases, in one place. Free.</div></div>
<div style="position:absolute;left:96px;right:96px;top:${story ? 1130 : 790}px;display:grid;grid-template-columns:repeat(3,1fr);gap:22px">${t.map((x, i) => `<div><img src="${x}" style="width:100%;border:1px solid rgba(239,230,210,.22);display:block"><div style="font-size:${story ? 28 : 24}px;color:#bfb49a;margin-top:16px;font-weight:500">${labels[i]}</div></div>`).join("")}</div>
<div class=foot style="bottom:${story ? 96 : 70}px"><span>Yaqeen Collective</span><span>Follow the WhatsApp Channel</span></div>`;
  fs.mkdirSync("public/media/community/share", { recursive: true });
  await shot(b, out, "share-invite", 1350, page(false)); await shot(b, out, "share-invite-story", 1920, page(true)); await b.close(); console.log("done"); })();
