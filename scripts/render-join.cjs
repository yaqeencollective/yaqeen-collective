/* Community growth artwork: obsidian and ivory, type only, no product imagery, no claims. Feed 1080x1350, Story 1080x1920. Run: node scripts/render-join.cjs */
const fs = require("fs"), { chromium } = require("playwright");
const b64 = (f) => fs.readFileSync(f).toString("base64");
const inter = b64("node_modules/@fontsource-variable/inter/files/inter-latin-standard-normal.woff2");
const mark = "data:image/png;base64," + b64("public/brand/mark-email-gold.png");
const BASE = `@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter});font-weight:100 900}*{margin:0;box-sizing:border-box}body{position:relative;overflow:hidden;font-family:Inter,-apple-system,sans-serif;color:#E7DDC8;background:#0D0D0D;-webkit-font-smoothing:antialiased}
.top{position:absolute;left:84px;right:84px;top:72px;display:flex;justify-content:space-between;align-items:center;font-size:21px;letter-spacing:.28em;text-transform:uppercase;color:#a79c86}.top img{height:84px}
.k{font-size:23px;letter-spacing:.28em;text-transform:uppercase;color:#AD945C}.h{font-weight:600;letter-spacing:-.055em;line-height:.94;color:#F5F1E8}.s{font-size:40px;line-height:1.32;color:#cfc6b2;margin-top:40px;letter-spacing:-.01em}
.pill{display:inline-flex;align-items:center;height:80px;padding:0 44px;border-radius:999px;background:#E7DDC8;color:#0D0D0D;font-size:29px;font-weight:600;margin-top:56px}
.dots{position:absolute;left:84px;display:flex;gap:10px}.dots i{width:10px;height:10px;border-radius:50%;background:rgba(231,221,200,.25)}.dots i.on{background:#E7DDC8}
.rule{height:1px;background:rgba(231,221,200,.18);margin:34px 0}.r{font-size:46px;font-weight:500;letter-spacing:-.03em;color:#F5F1E8}.r small{display:block;font-size:30px;font-weight:400;color:#a79c86;margin-top:8px;letter-spacing:-.01em}`;
const slides = [
  { k: "1-closer", n: 1, kick: "The Yaqeen community", head: "Closer to<br>what<br>matters.", sub: "Free to join. You choose how you hear from us." },
  { k: "2-first", n: 2, kick: "01  Early access", head: "First to<br>know.", sub: "New collections reach members before the public, wherever we can offer it." },
  { k: "3-restock", n: 3, kick: "02  Restocks", head: "Never miss<br>a restock.", sub: "A message when a favourite returns, so it does not sell out unseen." },
  { k: "4-giveaway", n: 4, kick: "03  Giveaways", head: "One piece<br>a month.", sub: "A premium piece given to the community. Free to enter." },
  { k: "5-vote", n: 5, kick: "04  Your say", head: "You decide<br>what we<br>make next.", sub: "Vote on colours and the products we make." },
  { k: "6-join", n: 6, kick: "Choose your way in", head: "Join the<br>community.", sub: "WhatsApp Channel or email. Free, and you can leave any time.", pill: "Link in bio" },
];
const dots = (n, bottom) => `<div class=dots style="bottom:${bottom}px">${slides.map((s) => `<i class="${s.n === n ? "on" : ""}"></i>`).join("")}</div>`;
const top = (l) => `<div class=top><span>${l || "Yaqeen Collective"}</span><img src="${mark}"></div>`;
const feed = (s) => `${top()}<div style="position:absolute;left:84px;right:84px;top:300px"><div class=k>${s.kick}</div><div class=h style="font-size:${s.n === 1 ? 190 : 150}px;margin-top:34px">${s.head}</div><div class=s>${s.sub}</div>${s.pill ? `<div class=pill>${s.pill}</div>` : ""}</div>${dots(s.n, 90)}`;
const story = (kick, head, sub, pill, extra) => `${top()}<div style="position:absolute;left:84px;right:84px;top:520px"><div class=k>${kick}</div><div class=h style="font-size:150px;margin-top:34px">${head}</div><div class=s>${sub}</div>${extra || ""}${pill ? `<div class=pill>${pill}</div>` : ""}</div>`;
const stories = {
  reasons: story("Why join", "Three<br>reasons.", "", "", `<div style="margin-top:60px"><div class=rule></div><div class=r>First to know<small>New collections before the public, where we can</small></div><div class=rule></div><div class=r>Restocks<small>A message when a favourite returns</small></div><div class=rule></div><div class=r>A monthly giveaway<small>Free to enter</small></div><div class=rule></div></div><div class=pill>Join the community</div>`),
  poll: story("Quick question", "Where should<br>we tell you<br>first?", "WhatsApp or email.<br>Vote below.", ""),
  email: story("The Yaqeen community", "Prefer<br>your inbox?", "The same early access and giveaways, by email. Free, and you choose what you hear.", "Join by email"),
  next: story("Your say", "What should<br>we make<br>next?", "Ask below. The best ideas go to the community vote.", ""),
  friend: story("Pass it on", "Know someone<br>who would<br>want this?", "Send them the Yaqeen community. Free to join.", "Share this story"),
};
(async () => { const b = await chromium.launch(); const out = "public/media/community/join"; fs.mkdirSync(out, { recursive: true });
  const shoot = async (name, h, html) => { const p = await b.newPage({ viewport: { width: 1080, height: h } }); await p.setContent(`<!doctype html><meta charset=utf-8><style>${BASE}body{width:1080px;height:${h}px}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}.png` }); await p.close(); };
  for (const s of slides) await shoot(`feed-${s.k}`, 1350, feed(s));
  for (const [k, html] of Object.entries(stories)) await shoot(`story-${k}`, 1920, html);
  await b.close(); console.log("done"); })();
