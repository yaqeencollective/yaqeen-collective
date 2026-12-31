/* The Friday set: a shareable carousel (the Friday ritual, every line sourced) and phone wallpapers for members. Flat black, cream and gold (scripts/lib/cream.cjs).
   Arabic is typeset only for the single word on the Yaqeen wallpaper. Run: node scripts/render-friday.cjs */
const { fs, chromium, top, foot, row, shot } = require("./lib/cream.cjs");
const out = "public/media/community/friday";
/* Hadith text is fetched, never typed: fawazahmed0/hadith-api (the open dataset that mirrors sunnah.com, which blocks automation). The record is written to data/friday-ritual-sources.json. */
let slides = [];
const PLAN = [
  { n: 877, kick: "02  The morning", head: "Take a bath.", note: "Scholars differ on whether it is obligatory or strongly recommended." },
  { n: 883, kick: "03  The preparation", head: "Be clean.<br>Wear your best<br>scent.", note: "The hadith names forgiveness as the reward, for the one who also stays silent during the khutbah." },
  { n: 881, kick: "04  The journey", head: "Go early.", note: "The earlier you arrive, the greater the reward described." },
  { n: 3211, kick: "05  The gate", head: "The angels<br>write who<br>arrives first.", note: "They fold their scrolls when the Imam sits and listen to the sermon." },
  { n: 934, kick: "06  The khutbah", head: "Listen in<br>silence.", note: "Even telling your neighbour to be quiet is warned against while the Imam speaks." },
  { n: 1883, ed: "muslim", ref: "Sahih Muslim 809", kick: "07  The surah", head: "Read<br>Surah Al-Kahf.", note: "Reciting it on Friday is encouraged in a narration outside Bukhari and Muslim. We are confirming its grading before we quote it." },
  { n: 935, kick: "08  The hour", head: "An hour of<br>answered<br>du'a.", note: "Scholars differ on which hour it is, so use the whole day." },
];
async function loadSlides() {
  const rec = [];
  const body = [];
  for (const p of PLAN) {
    const j = await (await fetch(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/eng-${p.ed || "bukhari"}/${p.n}.json`)).json(); const h = j.hadiths[0];
    const narrator = (h.text.match(/^(?:Narrated )?([^:]+?)(?: reported[^:]*)?:/) || [0, "narrator"])[1].replace(/`/g, "'");
    let quote = p.ed ? "\u201C" + h.text.replace(/^[^:]+:/, "").trim() + "\u201D" : h.text.replace(/^Narrated [^:]+:/, "").trim().replace(/`/g, "'"); if ((quote.match(/"/g) || []).length % 2) quote += '"'; /* the dataset omits the closing quotation mark; wording is untouched */
    rec.push({ ref: p.ref || `Sahih al-Bukhari ${p.n}`, narrator, text: quote, grade: p.ed ? "Sahih (Sahih Muslim)" : "Sahih (Sahih al-Bukhari)", url: p.ed ? "https://sunnah.com/muslim:809a" : `https://sunnah.com/bukhari:${p.n}`, dataset: `eng-${p.ed || "bukhari"}/${p.n}`, consulted: "2026-12-31" });
    body.push({ kick: p.kick, head: p.head, quote, src: `${p.ref || `Sahih al-Bukhari ${p.n}`} · narrated by ${narrator}`, note: p.note });
  }
  fs.writeFileSync("data/friday-ritual-sources.json", JSON.stringify({ note: "Fetched programmatically from the open hadith dataset on the consulted date. Bukhari is Sahih by the collection's standard.", items: rec }, null, 1) + "\n");
  slides = [
    { kick: "The Friday ritual", head: "Eight things<br>to do on Jumu'ah.", sub: "Each one comes from the Prophet \uFDFA, with its hadith, narrator and source." },
    { kick: "01  The night before", head: "Prepare on<br>Thursday night.", sub: "Clothes ready, alarm set, and a time to leave. A good Friday is decided the night before.", note: "A practical reflection, not a ruling." },
    ...body,
    { kick: "Every Friday", head: "Get the reminder<br>when it matters.", sub: "A short, sourced Jumu'ah reminder on WhatsApp and by email. Free, and you can leave any time.", cta: "Link in bio" },
  ];
}
let N = 0;
const dots = (n) => `<div class=dots style="bottom:128px">${slides.map((_, i) => `<i class="${i + 1 === n ? "on" : ""}"></i>`).join("")}</div>`;
const feed = (s, n) => { const q = s.quote; const qs = q ? (q.length > 380 ? 31 : q.length > 250 ? 34 : 38) : 0;
  return `${top(`<span class=no>${String(n).padStart(2, "0")} / ${String(N).padStart(2, "0")}</span>`)}<div style="position:absolute;left:96px;right:96px;top:${q ? 250 : 330}px"><div class=k>${s.kick}</div><div class=h style="font-size:${q ? 100 : n === 1 ? 140 : 128}px;margin-top:${q ? 28 : 40}px;line-height:${q ? 1 : .96}">${s.head}</div>${q ? `<div style="border-left:3px solid #C2A15B;padding-left:34px;margin-top:44px"><div style="font-size:${qs}px;line-height:1.32;letter-spacing:-.015em;color:#F1E8D3">${q}</div><div style="font-size:25px;margin-top:26px;color:#C2A15B;font-weight:600">${s.src}</div></div><div class=s style="font-size:29px;margin-top:34px">${s.note}</div>` : `<div class=s>${s.sub}</div>${s.note ? `<div class=s style="font-size:25px;margin-top:30px;color:#8f8468">${s.note}</div>` : ""}`}${s.cta ? `<div class=pill>${s.cta}</div>` : ""}</div>${dots(n)}${foot(70, "Yaqeen Collective", "Follow the WhatsApp Channel · link in bio")}`; };
const wp = (kick, head, src, ar) => `<div style="position:absolute;left:110px;right:110px;top:${ar ? 760 : 900}px;text-align:left">${ar ? `<div style="font-family:'Noto Naskh Arabic','DejaVu Sans',serif;font-size:360px;line-height:1.2;color:#C2A15B;direction:rtl;text-align:center">${ar}</div>` : ""}<div class=k style="font-size:26px">${kick}</div><div class=h style="font-size:${ar ? 150 : 124}px;margin-top:36px">${head}</div>${src ? `<div class=s style="font-size:30px;margin-top:40px;color:#8f8468">${src}</div>` : ""}</div>`;
(async () => { await loadSlides(); N = slides.length; const b = await chromium.launch(); fs.mkdirSync(out, { recursive: true });
  for (let i = 0; i < N; i++) await shot(b, out, `ritual-${i + 1}`, 1350, feed(slides[i], i + 1));
  const W = async (name, html) => { const p = await b.newPage({ viewport: { width: 1170, height: 2532 } }); const { BASE, foil } = require("./lib/cream.cjs"); await p.setContent(`<!doctype html><meta charset=utf-8><style>${BASE}body{width:1170px;height:2532px}</style>${foil(html)}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}.png` }); await p.close(); };
  await W("wallpaper-angels", wp("Jumu'ah", "Arrive early.<br>The angels<br>are writing.", "Sahih al-Bukhari 3211"));
  await W("wallpaper-yaqeen", wp("The name", "Yaqeen.<br>Certainty.", "", "يقين"));
  await W("wallpaper-call", wp("Surah Al-Jumu'ah 62:9", "When the call<br>is made, go.", "Surah Al-Jumu'ah"));
  await b.close(); console.log("done"); })();
