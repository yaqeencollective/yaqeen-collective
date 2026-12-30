/* The Friday set: a shareable carousel (the Friday ritual, every line sourced) and phone wallpapers for members. Flat black, cream and gold (scripts/lib/cream.cjs).
   Arabic is typeset only for the single word on the Yaqeen wallpaper. Run: node scripts/render-friday.cjs */
const { fs, chromium, top, foot, row, shot } = require("./lib/cream.cjs");
const out = "public/media/community/friday";
const slides = [
  { kick: "The Friday ritual", head: "Five things<br>to do on Jumu'ah.", sub: "Each one comes from the Prophet ﷺ or the Qur'an, with its source." },
  { kick: "01  The night before", head: "Plan your<br>morning.", sub: "Clothes ready, alarm set, and a time to leave. A good Friday is decided on Thursday night.", src: "" },
  { kick: "02  The morning", head: "Take a bath.", sub: "\u201CAnyone of you attending the Friday (prayers) should take a bath.\u201D", src: "Sahih al-Bukhari 877. Scholars differ on whether it is obligatory or strongly recommended." },
  { kick: "03  The journey", head: "Go early.", sub: "The Prophet ﷺ described a greater reward for the one who goes earlier.", src: "Sahih al-Bukhari 881" },
  { kick: "04  The gate", head: "The angels<br>write who<br>arrives first.", sub: "They fold their scrolls when the Imam sits and listen to the sermon.", src: "Sahih al-Bukhari 3211" },
  { kick: "05  The khutbah", head: "Listen in<br>silence.", sub: "Even telling your neighbour to be quiet is warned against while the Imam speaks.", src: "Sahih al-Bukhari 934" },
  { kick: "Every Friday", head: "Get the reminder<br>when it matters.", sub: "A short, sourced Jumu'ah reminder on WhatsApp and by email. Free, and you can leave any time.", cta: "Link in bio" },
];
const N = slides.length;
const dots = (n) => `<div class=dots style="bottom:128px">${slides.map((_, i) => `<i class="${i + 1 === n ? "on" : ""}"></i>`).join("")}</div>`;
const feed = (s, n) => `${top(`<span class=no>0${n} / 0${N}</span>`)}<div style="position:absolute;left:96px;right:96px;top:330px"><div class=k>${s.kick}</div><div class=h style="font-size:${n === 1 ? 140 : 128}px;margin-top:40px">${s.head}</div><div class=s>${s.sub}</div>${s.src ? `<div class=s style="font-size:25px;margin-top:30px;color:#8f8468">${s.src}</div>` : ""}${s.cta ? `<div class=pill>${s.cta}</div>` : ""}</div>${dots(n)}${foot(70, "Yaqeen Collective", "Follow the WhatsApp Channel · link in bio")}`;
const wp = (kick, head, src, ar) => `<div style="position:absolute;left:110px;right:110px;top:${ar ? 760 : 900}px;text-align:left">${ar ? `<div style="font-family:'Noto Naskh Arabic','DejaVu Sans',serif;font-size:360px;line-height:1.2;color:#C2A15B;direction:rtl;text-align:center">${ar}</div>` : ""}<div class=k style="font-size:26px">${kick}</div><div class=h style="font-size:${ar ? 150 : 124}px;margin-top:36px">${head}</div>${src ? `<div class=s style="font-size:30px;margin-top:40px;color:#8f8468">${src}</div>` : ""}</div>`;
(async () => { const b = await chromium.launch(); fs.mkdirSync(out, { recursive: true });
  for (let i = 0; i < N; i++) await shot(b, out, `ritual-${i + 1}`, 1350, feed(slides[i], i + 1));
  const W = async (name, html) => { const p = await b.newPage({ viewport: { width: 1170, height: 2532 } }); const { BASE, foil } = require("./lib/cream.cjs"); await p.setContent(`<!doctype html><meta charset=utf-8><style>${BASE}body{width:1170px;height:2532px}</style>${foil(html)}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}.png` }); await p.close(); };
  await W("wallpaper-angels", wp("Jumu'ah", "Arrive early.<br>The angels<br>are writing.", "Sahih al-Bukhari 3211"));
  await W("wallpaper-yaqeen", wp("The name", "Yaqeen.<br>Certainty.", "", "يقين"));
  await W("wallpaper-call", wp("Surah Al-Jumu'ah 62:9", "When the call<br>is made, go.", "Surah Al-Jumu'ah"));
  await b.close(); console.log("done"); })();
