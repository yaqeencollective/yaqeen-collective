/* Daily Deen reminder cards, the "Yaqeen" series and the Early Bird challenge. Flat black, cream and gold (scripts/lib/cream.cjs). The image carries English only
   (Arabic goes in the post text) except the three single-term Arabic words of the series, set without marks. Run: node scripts/render-series.cjs */
const { fs, chromium, top, foot, row, shot, surahCite } = require("./lib/cream.cjs");
const CTA = "Follow the Channel · link in bio";
const esc = (s) => s.replace(/\s*\(ﷺ\)/g, " ﷺ").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const daily = JSON.parse(fs.readFileSync("data/daily-reminders.json", "utf8")).items;
const risky = /[\u06D6-\u06ED\u08D3-\u08FF\u06DD]/;
const dailyCard = (it, i) => { const q = it.quote.replace(/\.$/, ""); const ar = it.arabic && it.arabic.length < 100 && !risky.test(it.arabic) ? it.arabic : "";
  const size = ar ? (q.length > 100 ? 56 : 64) : q.length > 130 ? 64 : q.length > 80 ? 78 : 92;
  return `${["", "<!--light-->", "<!--stone-->"][i % 3]}${top()}<div style="position:absolute;left:96px;right:96px;top:300px"><div class=k>${esc(it.title)}</div>${ar ? `<div class=ar style="font-size:70px;line-height:1.8;margin-top:48px;text-align:right">${esc(ar)}</div>` : ""}<div class=h style="font-size:${size}px;margin-top:${ar ? 44 : 56}px;letter-spacing:-.045em">${esc(q)}${/[?!]$/.test(q) ? "" : "."}</div></div>${foot(70, esc(surahCite(it.ref)), "")}`; };
const series = [
  { ar: "يقين", kick: "A series", head: "Yaqeen.", sub: "The word behind our name." },
  { kick: "What it means", head: "Certainty.", sub: "Conviction so firm that doubt cannot move it. We try to hold everything we make, and everything we say, to that standard." },
  { kick: "Three levels", head: "The Qur'an names<br>three levels<br>of certainty.", sub: "Swipe to see each one, with its verse." },
  { ar: "علم اليقين", kick: "01  Knowledge of certainty", head: "Know it.", sub: "\u201CNo! If you only knew with knowledge of certainty...\u201D", src: "Surah At-Takathur 102:5, Sahih International" },
  { ar: "عين اليقين", kick: "02  The eye of certainty", head: "See it.", sub: "\u201CThen you will surely see it with the eye of certainty.\u201D", src: "Surah At-Takathur 102:7, Sahih International" },
  { ar: "حق اليقين", kick: "03  The truth of certainty", head: "Live it.", sub: "\u201CAnd indeed, it is the truth of certainty.\u201D", src: "Surah Al-Haqqah 69:51, Sahih International" },
  { kick: "Certainty and patience", head: "They go<br>together.", sub: "\u201C...when they were patient and [when] they were certain of Our signs.\u201D", src: "Surah As-Sajdah 32:24, Sahih International" },
  { kick: "Follow the series", head: "More in the<br>Channel.", sub: "Short, sourced reminders on WhatsApp and by email. Free, and you can leave any time.", cta: "Link in bio" },
];
const N = series.length;
const dots = (n) => `<div class=dots style="bottom:128px">${series.map((_, i) => `<i class="${i + 1 === n ? "on" : ""}"></i>`).join("")}</div>`;
const sl = (s, n) => `${top(`<span class=no>0${n} / 0${N}</span>`)}<div style="position:absolute;left:96px;right:96px;top:${s.ar ? 250 : 360}px">${s.ar ? `<div style="font-family:'Noto Naskh Arabic','DejaVu Sans',serif;direction:rtl;text-align:left;font-size:${s.ar.length > 6 ? 130 : 250}px;line-height:1.5;color:#C2A15B">${s.ar}</div>` : ""}<div class=k style="margin-top:${s.ar ? 56 : 0}px">${s.kick}</div><div class=h style="font-size:${n === 1 ? 190 : s.ar ? 120 : 128}px;margin-top:34px">${s.head}</div><div class=s>${s.sub}</div>${s.src ? `<div class=s style="font-size:25px;margin-top:26px;color:#8f8468">${s.src}</div>` : ""}${s.cta ? `<div class=pill>${s.cta}</div>` : ""}</div>${dots(n)}${foot(70, "Yaqeen Collective", "Follow the WhatsApp Channel")}`;
const challenge = {
  "challenge-announce": `${top("Early Bird challenge")}<div style="position:absolute;left:96px;right:96px;top:300px"><div class=k>Every Friday in January</div><div class=h style="font-size:136px;margin-top:40px">The Early Bird<br>challenge.</div><div class=s>Arrive at Jumu'ah early, four Fridays in a row. No prize, just the habit, and the angels at the gate.</div></div>${foot(70, "Sahih al-Bukhari 3211", "Follow the WhatsApp Channel")}`,
  "challenge-tracker": `${top("Early Bird challenge")}<div style="position:absolute;left:96px;right:96px;top:290px"><div class=k>Your four Fridays</div><div class=h style="font-size:120px;margin-top:36px">Tick them<br>off.</div><div class=rc style="margin-top:50px">${row("Friday 1 January", "First Jumu'ah of 2027")}${row("Friday 8 January", "Phone on silent")}${row("Friday 15 January", "A du'a from the cave")}${row("Friday 22 January", "When the call is made, go")}<div class=rule></div></div></div>${foot(70, "Screenshot and share it", "Follow the WhatsApp Channel")}`,
};
(async () => { const b = await chromium.launch();
  const d = "public/media/community/daily"; fs.mkdirSync(d, { recursive: true }); for (let i = 0; i < daily.length; i++) await shot(b, d, String(i + 1).padStart(2, "0"), 1350, dailyCard(daily[i], i));
  const s = "public/media/community/series"; fs.mkdirSync(s, { recursive: true }); for (let i = 0; i < N; i++) await shot(b, s, `yaqeen-${i + 1}`, 1350, sl(series[i], i + 1));
  for (const [k, h] of Object.entries(challenge)) await shot(b, s, k, 1350, h);
  await b.close(); console.log("done"); })();
