/* Community growth artwork: cream and gold with black type, Inter with its optical-size axis, hairline frame, soft grain. Arabic is typeset (Amiri), never generated.
   Feed 1080x1350, Story 1080x1920. Run: node scripts/render-join.cjs */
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
.ar{font-family:Amiri,serif;direction:rtl;color:#0D0D0D;text-wrap:balance}`;
const slides = [
  { k: "1-closer", n: 1, kick: "The Yaqeen community", head: "Closer to<br>what<br>matters.", sub: "Free to join. You choose how you hear from us." },
  { k: "2-first", n: 2, kick: "01  Early access", head: "First to<br>know.", sub: "New collections reach members before the public, wherever we can offer it." },
  { k: "3-restock", n: 3, kick: "02  Restocks", head: "Never miss<br>a restock.", sub: "A message when a favourite returns, so it does not sell out unseen." },
  { k: "4-giveaway", n: 4, kick: "03  The first giveaway", head: "100 followers.<br>First giveaway.", sub: "When the Channel reaches 100 followers, the first giveaway opens. Free to enter, no purchase needed." },
  { k: "5-vote", n: 5, kick: "04  Your say", head: "You decide<br>what we<br>make next.", sub: "Vote on colours and the products we make." },
  { k: "6-join", n: 6, kick: "Choose your way in", head: "Help us<br>get to 100.", sub: "Follow the Channel or join by email. Free, and you can leave any time.", pill: "Link in bio" },
];
const dots = (n, bottom) => `<div class=dots style="bottom:${bottom}px">${slides.map((x) => `<i class="${x.n === n ? "on" : ""}"></i>`).join("")}</div>`;
const top = (l) => `<div class=top><img src="${mark}"><span>${l || "Yaqeen Collective"}</span></div>`;
const foot = (bottom, l, r) => `<div class=foot style="bottom:${bottom}px"><span>${l}</span><span>${r}</span></div>`;
const feed = (s) => `${top()}<div class=ghost style="bottom:130px">0${s.n}</div><div style="position:absolute;left:96px;right:96px;top:330px"><div class=k>${s.kick}</div><div class=h style="font-size:${s.n === 1 ? 196 : s.n === 4 ? 136 : 158}px;margin-top:40px">${s.head}</div><div class=s>${s.sub}</div>${s.pill ? `<div class=pill>${s.pill}</div>` : ""}</div>${dots(s.n, 108)}${foot(70, "", "yaqeencollective.com/community")}`;
const story = (kick, head, sub, pill, extra) => `${top()}<div style="position:absolute;left:96px;right:96px;top:500px"><div class=k>${kick}</div><div class=h style="font-size:156px;margin-top:40px">${head}</div>${sub ? `<div class=s>${sub}</div>` : ""}${extra || ""}${pill ? `<div class=pill>${pill}</div>` : ""}</div>${foot(96, "Yaqeen Collective", "yaqeencollective.com")}`;
const row = (t, sm) => `<div class=rule></div><div class=r>${t}<small>${sm}</small></div>`;
const progress = (n) => `${top()}<div style="position:absolute;left:96px;right:96px;top:470px"><div class=k>The first giveaway</div><div class=h style="font-size:250px;margin-top:36px">${n}<span style="font-size:96px;letter-spacing:-.03em;font-weight:500"> of 100</span></div><div class=s>Channel followers. At 100, the first giveaway opens. Free to enter.</div><div style="margin-top:64px;height:28px;border-radius:14px;background:rgba(13,13,13,.14)"><div style="height:28px;width:${n}%;border-radius:14px;background:#0D0D0D"></div></div><div class=pill>Follow the Channel</div></div>${foot(96, "Yaqeen Collective", "yaqeencollective.com")}`;
const cards = {
  "feed-0-start": `${top()}<div style="position:absolute;left:96px;right:96px;top:270px"><div class=k>Start here</div><div class=h style="font-size:112px;margin-top:30px">Welcome to the<br>Yaqeen Channel.</div><div class=rc style="margin-top:44px">${row("First to know", "New collections before the public, where we can")}${row("Restocks", "A message when a favourite returns")}${row("Beneficial reminders", "Short, sourced and worth your time")}${row("First giveaway at 100", "Opens when this Channel reaches 100 followers")}<div class=rule></div></div></div>${foot(70, "No spam. Leave any time.", "yaqeencollective.com")}`,
  "feed-meaning": `${top()}<div style="position:absolute;left:96px;right:96px;top:300px;text-align:center"><div class=k style="justify-content:center">The name</div><div class=ar style="font-size:330px;line-height:1.25;margin-top:34px">يقين</div><div class=h style="font-size:128px;margin-top:6px">Yaqeen.<br>Certainty.</div><div class=s style="margin:40px auto 0;max-width:760px">Firm, settled conviction. The standard we hold the brand to, and the reason for the name.</div></div>${foot(70, "Yaqeen Collective", "yaqeencollective.com")}`,
  "feed-verse": `${top("Qur'an 32:24")}<div style="position:absolute;left:96px;right:96px;top:330px"><div class=k>Patience and certainty</div><div class=h style="font-size:84px;line-height:1.04;letter-spacing:-.045em;margin-top:56px">And We made from among them leaders guiding by Our command when they were patient and [when] they were certain of Our signs.</div><div class=s style="font-size:30px;margin-top:56px">The Arabic is in the caption, copied from quran.com.</div></div>${foot(70, "Qur'an 32:24 · Sahih International", "quran.com")}`,
  "feed-shemagh": `${top()}<div style="position:absolute;left:96px;right:96px;top:280px"><div class=k>Style guide</div><div class=h style="font-size:112px;margin-top:30px">Three ways to<br>wear a shemagh.</div><div class=rc style="margin-top:44px">${row("01  The drape", "Folded into a triangle, over the head, ends hanging free")}${row("02  The neck wrap", "Worn like a scarf when it is cold")}${row("03  The head wrap", "Wound around the head and tucked in place")}<div class=rule></div></div></div>${foot(70, "Yaqeen Collective", "yaqeencollective.com")}`,
};
const stories = {
  reasons: story("Why follow", "Three<br>reasons.", "", "Follow the Channel", `<div style="margin-top:56px">${row("First to know", "New collections before the public, where we can")}${row("Restocks", "A message when a favourite returns")}${row("First giveaway at 100", "When the Channel reaches 100 followers")}<div class=rule></div></div>`),
  poll: story("Quick question", "Where should<br>we tell you<br>first?", "WhatsApp or email.<br>Vote below.", ""),
  email: story("The Yaqeen community", "Prefer<br>your inbox?", "The same early access and giveaways, by email. Free, and you choose what you hear.", "Join by email"),
  next: story("Your say", "What should<br>we make<br>next?", "Ask below. The best ideas go to the community vote.", ""),
  progress25: progress(25), progress50: progress(50), progress75: progress(75),
  missed: `${top()}<div style="position:absolute;left:96px;right:96px;top:250px"><div class=k>Inside the Channel</div><div class=h style="font-size:136px;margin-top:30px">What you<br>missed.</div></div><div style="position:absolute;left:96px;right:96px;top:660px;height:860px;border-radius:44px;background:#0D0D0D;display:flex;align-items:center;justify-content:center;color:#7a7160;font-size:28px;letter-spacing:.24em;text-transform:uppercase">Place your screenshot here</div><div style="position:absolute;left:96px;right:96px;bottom:130px"><div class=r style="padding:0;font-size:42px">Follow the Yaqeen Channel<small>Link sticker below. Free, leave any time.</small></div></div>`,
  friend: story("Pass it on", "Know someone<br>who would<br>want this?", "Send them the Yaqeen community. Free to join.", "Share this story"),
};
(async () => { const b = await chromium.launch(); const out = "public/media/community/join"; fs.mkdirSync(out, { recursive: true });
  const shoot = async (name, h, html) => { const p = await b.newPage({ viewport: { width: 1080, height: h } }); await p.setContent(`<!doctype html><meta charset=utf-8><style>${BASE}body{width:1080px;height:${h}px}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${name}.png` }); await p.close(); };
  for (const x of slides) await shoot(`feed-${x.k}`, 1350, feed(x));
  for (const [k, html] of Object.entries(cards)) await shoot(k, 1350, html);
  for (const [k, html] of Object.entries(stories)) await shoot(`story-${k}`, 1920, html);
  await b.close(); console.log("done"); })();
