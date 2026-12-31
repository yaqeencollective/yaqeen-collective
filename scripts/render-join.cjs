/* Community growth artwork (why join). Shared style: scripts/lib/cream.cjs. Run: node scripts/render-join.cjs */
const { fs, chromium, top, foot, row, shot } = require("./lib/cream.cjs");
/* Qur'an 32:24: Arabic is fetched from quran.com (never typed) and set in Amiri, which renders the Quranic annotation marks; the system Naskh font shows them as empty boxes. The last word (yuqinun, "they are certain") is the highlighted word. */
const AMIRI = (w) => fs.readFileSync(`node_modules/@fontsource/amiri/files/amiri-arabic-${w}-normal.woff2`).toString("base64");
let VERSE_AR_HTML = "";
async function loadVerse() {
  const j = await (await fetch("https://api.quran.com/api/v4/quran/verses/uthmani?verse_key=32:24")).json();
  const t = j.verses[0].text_uthmani.trim(); const w = t.split(" "); const last = w.pop();
  if (!/\u064A\u064F\u0648\u0642\u0650\u0646\u064F\u0648\u0646\u064E/.test(last)) throw new Error("unexpected last word: " + last);
  VERSE_AR_HTML = `${w.join(" ")} <span class=ayq>${last}</span>`;
}
const slides = [
  { k: "1-closer", n: 1, kick: "The Yaqeen community", head: "Closer to<br>what<br>matters.", sub: "Free to join. You choose how you hear from us." },
  { k: "2-first", n: 2, kick: "Early access", head: "First to<br>know.", sub: "New collections reach members before the public, wherever we can." },
  { k: "3-restock", n: 3, kick: "Restocks", head: "Never miss<br>a restock.", sub: "A message the moment a favourite returns." },
  { k: "4-giveaway", n: 4, kick: "The first giveaway", head: "A shemagh<br>and a kufi.", sub: "Two winners. Entries close 17 January (24 if under 100). Free to enter, no purchase needed." },
  { k: "5-vote", n: 5, kick: "Your say", head: "You decide<br>what we<br>make next.", sub: "Vote on colours and on the products we make." },
  { k: "6-join", n: 6, kick: "Join in a minute", head: "Help us<br>get to 100.", sub: "Follow the Channel or join by email. Free, and you can leave whenever you like.", pill: "Link in bio" },
];
const dots = (n, bottom) => `<div class=dots style="bottom:${bottom}px">${slides.map((x) => `<i class="${x.n === n ? "on" : ""}"></i>`).join("")}</div>`;
const feed = (s) => `${top(`<span class=no>0${s.n} / 0${slides.length}</span>`)}<div style="position:absolute;left:96px;right:96px;top:330px"><div class=k>${s.kick}</div><div class=h style="font-size:${s.n === 1 ? 196 : s.n === 4 ? 136 : 158}px;margin-top:40px">${s.head}</div><div class=s>${s.sub}</div>${s.pill ? `<div class=pill>${s.pill}</div>` : ""}</div>${dots(s.n, 128)}${foot(70, "", "Follow the WhatsApp Channel · link in bio")}`;
const story = (kick, head, sub, pill, extra) => `${top()}<div style="position:absolute;left:96px;right:96px;top:500px"><div class=k>${kick}</div><div class=h style="font-size:156px;margin-top:40px">${head}</div>${sub ? `<div class=s>${sub}</div>` : ""}${extra || ""}${pill ? `<div class=pill>${pill}</div>` : ""}</div>${foot(96, "yaqeencollective.com", "Follow the WhatsApp Channel · link in bio")}`;
const progress = (n) => `${top()}<div style="position:absolute;left:96px;right:96px;top:470px"><div class=k>The first giveaway</div><div class=h style="font-size:250px;margin-top:36px">${n}<span style="font-size:96px;letter-spacing:-.03em;font-weight:500"> of 100</span></div><div class=s>Channel followers. At 100, the first giveaway opens. Free to enter.</div><div style="margin-top:64px;height:28px;border-radius:14px;background:rgba(13,13,13,.14)"><div style="height:28px;width:${n}%;border-radius:14px;background:#0D0D0D"></div></div><div class=pill>Follow the Channel</div></div>${foot(96, "yaqeencollective.com", "Follow the WhatsApp Channel · link in bio")}`;
const cards = {
  "feed-0-start": `${top()}<div style="position:absolute;left:96px;right:96px;top:270px"><div class=k>Start here</div><div class=h style="font-size:112px;margin-top:30px">Welcome to the<br>Yaqeen Channel.</div><div class=rc style="margin-top:44px">${row("First to know", "New collections before the public, where we can")}${row("Restocks", "A message when a favourite returns")}${row("Beneficial reminders", "Short, sourced and worth your time")}${row("First giveaway at 100", "Opens when this Channel reaches 100 followers")}<div class=rule></div></div></div>${foot(70, "No spam. Leave any time.", "yaqeencollective.com")}`,
  "feed-meaning": `${top()}<div style="position:absolute;left:96px;right:96px;top:300px;text-align:center"><div class=k style="justify-content:center">The name</div><div class=ar style="font-size:330px;line-height:1.25;margin-top:34px">يقين</div><div class=h style="font-size:128px;margin-top:6px">Yaqeen.<br>Certainty.</div><div class=s style="margin:40px auto 0;max-width:760px">Firm, settled conviction. The standard we hold the brand to, and the reason for the name.</div></div>${foot(70, "Yaqeen Collective", "yaqeencollective.com")}`,
  get "feed-verse"() { return `<style>@font-face{font-family:AmiriQ;src:url(data:font/woff2;base64,${AMIRI("400")});font-weight:400}@font-face{font-family:AmiriQ;src:url(data:font/woff2;base64,${AMIRI("700")});font-weight:700}.vq{font-family:AmiriQ,serif;font-size:84px;line-height:1.95;direction:rtl;text-align:right;color:#F1E8D3}.ayq{font-weight:700;color:#C2A15B}.hl{font-weight:800;color:#C2A15B}</style>${top("Qur'an 32:24")}<div style="position:absolute;left:96px;right:96px;top:250px"><div class=k>Patience and certainty</div><div class=vq style="margin-top:60px">${VERSE_AR_HTML}</div><div style="height:1px;background:rgba(239,230,210,.18);margin:56px 0 52px"></div><div class=h style="font-size:56px;line-height:1.1;letter-spacing:-.04em;font-weight:500">And We made from among them leaders guiding by Our command when they were patient and [when] they were <b class=hl>certain</b> of Our signs.</div></div>${foot(70, "Surah As-Sajdah 32:24, Sahih International", "quran.com")}`; },
  "feed-shemagh": `${top()}<div style="position:absolute;left:96px;right:96px;top:280px"><div class=k>Style guide</div><div class=h style="font-size:112px;margin-top:30px">Three ways to<br>wear a shemagh.</div><div class=rc style="margin-top:44px">${row("01  The drape", "Folded into a triangle, over the head, ends hanging free")}${row("02  The neck wrap", "Worn like a scarf when it is cold")}${row("03  The head wrap", "Wound around the head and tucked in place")}<div class=rule></div></div></div>${foot(70, "Yaqeen Collective", "yaqeencollective.com")}`,
};
const stories = {
  reasons: story("Why follow", "Three<br>reasons.", "", "Follow the Channel", `<div style="margin-top:56px">${row("First to know", "New collections before the public, where we can")}${row("Restocks", "A message when a favourite returns")}${row("First giveaway", "Two winners, entries close 17 January")}<div class=rule></div></div>`),
  poll: story("Quick question", "Where should<br>we tell you<br>first?", "WhatsApp or email.<br>Vote below.", ""),
  email: story("The Yaqeen community", "Prefer<br>your inbox?", "The same early access and giveaways, by email. Free, and you choose what you hear.", "Join by email"),
  next: story("Your say", "What should<br>we make<br>next?", "Ask below. The best ideas go to the community vote.", ""),
  progress25: progress(25), progress50: progress(50), progress75: progress(75),
  missed: `${top()}<div style="position:absolute;left:96px;right:96px;top:250px"><div class=k>Inside the Channel</div><div class=h style="font-size:136px;margin-top:30px">What you<br>missed.</div></div><div style="position:absolute;left:96px;right:96px;top:660px;height:860px;border-radius:44px;background:#0D0D0D;display:flex;align-items:center;justify-content:center;color:#7a7160;font-size:28px;letter-spacing:.24em;text-transform:uppercase">Place your screenshot here</div><div style="position:absolute;left:96px;right:96px;bottom:130px"><div class=r style="padding:0;font-size:42px">Follow the Yaqeen Channel<small>Link sticker below. Free, leave any time.</small></div></div>`,
  friend: story("Pass it on", "Know someone<br>who would<br>want this?", "Send them the Yaqeen community. Free to join.", "Share this story"),
};
(async () => { await loadVerse(); const b = await chromium.launch(); const out = "public/media/community/join"; fs.mkdirSync(out, { recursive: true });
  const shoot = (name, h, html) => shot(b, out, name, h, html);
  for (const x of slides) await shoot(`feed-${x.k}`, 1350, feed(x));
  for (const [k, html] of Object.entries(cards)) await shoot(k, 1350, html);
  for (const [k, html] of Object.entries(stories)) await shoot(`story-${k}`, 1920, html);
  await b.close(); console.log("done"); })();
