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
  { n: 1883, ed: "muslim", ref: "Sahih Muslim 809a", special: "kahf", kick: "07  The surah", head: "Read<br>Surah Al-Kahf.", note: "The Muslim hadith is about memorising the first ten verses. It does not by itself establish Friday recitation; the Friday narration above is the source for that." },
  { n: 1047, ed: "abudawud", ref: "Sunan Abu Dawud 1047", special: "salawat", kick: "08  The blessings", head: "Send more<br>blessings on<br>the Prophet<span style=\"font-size:.5em;margin-left:.3em\">\uFDFA</span>.", note: "Grading attributed to al-Albani, as listed on sunnah.com." },
  { n: 935, kick: "09  The hour", head: "An hour of<br>answered<br>du'a.", note: "Scholars differ on which hour it is, so use the whole day." },
];
async function loadSlides() {
  const rec = [];
  const body = [];
  for (const p of PLAN) {
    const j = await (await fetch(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/eng-${p.ed || "bukhari"}/${p.n}.json`)).json(); const h = j.hadiths[0];
    const narrator = (h.text.match(/^(?:Narrated )?([^:]+?)(?: reported[^:]*)?:/) || [0, "narrator"])[1].replace(/`/g, "'");
    if (p.special === "salawat") { const t = h.text; const i1 = t.indexOf("Among the most excellent of your days is Friday"); const i2 = t.indexOf("so invoke more blessings on me that day"); const end = "for your blessings will be submitted to me"; const i3 = t.indexOf(end) + end.length; if (i1 < 0 || i2 < 0 || i3 < end.length) throw new Error("excerpt not found"); p.excerpt = `\u201C${t.slice(i1, t.indexOf(";", i1) > 0 ? t.indexOf(";", i1) : i1 + 47)}; \u2026 ${t.slice(i2, i3)}.\u201D`; p.grades = h.grades; const q = await (await fetch("https://api.quran.com/api/v4/verses/by_key/33:56?translations=20")).json(); p.ayah = q.verse.translations[0].text.replace(/<[^>]+>/g, ""); }
    let quote = p.ed ? "\u201C" + h.text.replace(/^[^:]+:/, "").trim() + "\u201D" : h.text.replace(/^Narrated [^:]+:/, "").trim().replace(/`/g, "'"); if ((quote.match(/"/g) || []).length % 2) quote += '"'; /* the dataset omits the closing quotation mark; wording is untouched */
    const refName = p.ref || `Sahih al-Bukhari ${p.n}`;
    const meta = p.special === "salawat" ? { collection: "Sunan Abu Dawud", grade: "Sahih", grader: "al-Albani (as listed on sunnah.com)", otherGraders: (p.grades || []).filter((g) => g.name !== "Al-Albani").map((g) => `${g.name}: ${g.grade}`), url: "https://sunnah.com/abudawud:1047" }
      : p.special === "kahf" ? { collection: "Sahih Muslim", grade: "Sahih", grader: "the collection's standard (Imam Muslim)", url: "https://sunnah.com/muslim:809a" }
      : { collection: "Sahih al-Bukhari", grade: "Sahih", grader: "the collection's standard (Imam al-Bukhari)", url: `https://sunnah.com/bukhari:${p.n}` };
    rec.push({ ref: refName, narrator, text: p.excerpt || quote, ...meta, dataset: `eng-${p.ed || "bukhari"}/${p.n}`, consulted: "2026-12-31" });
    const slide = { kick: p.kick, head: p.head, quote: p.excerpt || quote, src: `${refName} · narrated by ${narrator}${p.special === "salawat" ? " · Sahih (al-Albani)" : ""}`, note: p.note };
    if (p.special === "kahf") slide.pre = { text: "On Friday: reading Surah Al-Kahf brings light between the two Fridays.", src: "Narration, summarised \u00B7 Mishkat al-Masabih 2175 (also sunnah.com/virtues:36) \u00B7 Hasan (al-Albani)" };
    if (p.special === "salawat") slide.post = { text: p.ayah, src: "Surah Al-Ahzab 33:56 \u00B7 Sahih International" };
    body.push(slide);
  }
  rec.push({ ref: "Mishkat al-Masabih 2175 (Friday recitation of Surah Al-Kahf: light between the two Fridays)", collection: "Mishkat al-Masabih", grade: "Hasan", grader: "al-Albani (as listed on sunnah.com)", url: "https://sunnah.com/mishkat:2175", alsoSee: "https://sunnah.com/virtues:36", claimType: "paraphrase (wording not fetched: sunnah.com blocks automation; the founder consulted the pages)", consulted: "2026-12-31", exception: "Hasan narration shown as an identified exception to the Sahih-first standard; requires founder approval before publishing." });
  rec.push({ ref: "Surah Al-Ahzab 33:56", collection: "Qur'an", grade: "Qur'an", grader: "n/a", url: "https://quran.com/33/56", consulted: "2026-12-31" });
  fs.writeFileSync("data/friday-ritual-sources.json", JSON.stringify({ note: "Fetched programmatically from the open hadith dataset on the consulted date. Bukhari is Sahih by the collection's standard.", items: rec }, null, 1) + "\n");
  slides = [
    { kick: "The Friday ritual", head: "Nine things<br>to do on Jumu'ah.", sub: "Each one comes from the Prophet \uFDFA, with its hadith, narrator and source." },
    { kick: "01  The night before", head: "Prepare on<br>Thursday night.", sub: "Clothes ready, alarm set, and a time to leave. A good Friday is decided the night before.", note: "A practical reflection, not a ruling." },
    ...body,
    { kick: "Every Friday", head: "Get the reminder<br>when it matters.", sub: "A short, sourced Jumu'ah reminder on WhatsApp and by email. Free, and you can leave any time.", cta: "Link in bio" },
  ];
}
let N = 0;
const dots = (n) => `<div class=dots style="bottom:128px">${slides.map((_, i) => `<i class="${i + 1 === n ? "on" : ""}"></i>`).join("")}</div>`;
const feed = (s, n) => { const q = s.quote; const qs = q ? (q.length > 380 ? 31 : q.length > 250 ? 34 : 38) : 0;
  return `${top(`<span class=no>${String(n).padStart(2, "0")} / ${String(N).padStart(2, "0")}</span>`)}<div style="position:absolute;left:96px;right:96px;top:${q ? 250 : 330}px"><div class=k>${s.kick}</div><div class=h style="font-size:${q ? 100 : n === 1 ? 140 : 128}px;margin-top:${q ? 28 : 40}px;line-height:${q ? 1 : .96}">${s.head}</div>${q ? `${s.pre ? `<div style="border-left:3px solid #C2A15B;padding-left:34px;margin-top:36px"><div style="font-size:36px;line-height:1.28;letter-spacing:-.015em;color:#F1E8D3">${s.pre.text}</div><div style="font-size:23px;margin-top:16px;color:#C2A15B;font-weight:600">${s.pre.src}</div></div>` : ""}<div style="border-left:3px solid #C2A15B;padding-left:34px;margin-top:${s.pre ? 28 : 44}px"><div style="font-size:${qs}px;line-height:1.32;letter-spacing:-.015em;color:#F1E8D3">${q}</div><div style="font-size:25px;margin-top:26px;color:#C2A15B;font-weight:600">${s.src}</div></div>${s.post ? `<div style="border-left:3px solid #C2A15B;padding-left:34px;margin-top:28px"><div style="font-size:30px;line-height:1.28;letter-spacing:-.015em;color:#F1E8D3">${s.post.text}</div><div style="font-size:23px;margin-top:14px;color:#C2A15B;font-weight:600">${s.post.src}</div></div>` : ""}<div class=s style="font-size:${s.pre || s.post ? 25 : 29}px;margin-top:${s.pre || s.post ? 24 : 34}px">${s.note}</div>` : `<div class=s>${s.sub}</div>${s.note ? `<div class=s style="font-size:25px;margin-top:30px;color:#8f8468">${s.note}</div>` : ""}`}${s.cta ? `<div class=pill>${s.cta}</div>` : ""}</div>${dots(n)}${foot(70, "Yaqeen Collective", "Follow the WhatsApp Channel · link in bio")}`; };
const wp = (kick, head, src, ar) => `<div style="position:absolute;left:110px;right:110px;top:${ar ? 760 : 900}px;text-align:left">${ar ? `<div style="font-family:'Noto Naskh Arabic','DejaVu Sans',serif;font-size:360px;line-height:1.2;color:#C2A15B;direction:rtl;text-align:center">${ar}</div>` : ""}<div class=k style="font-size:26px">${kick}</div><div class=h style="font-size:${ar ? 150 : 124}px;margin-top:36px">${head}</div>${src ? `<div class=s style="font-size:30px;margin-top:40px;color:#8f8468">${src}</div>` : ""}</div>`;
(async () => { await loadSlides(); N = slides.length; const b = await chromium.launch(); fs.mkdirSync(out, { recursive: true });
  for (let i = 0; i < N; i++) await shot(b, out, `ritual-${i + 1}`, 1350, feed(slides[i], i + 1));
  const W = async (name, html) => { const p = await b.newPage({ viewport: { width: 1170, height: 2532 } }); const { BASE, foil } = require("./lib/cream.cjs"); await p.setContent(`<!doctype html><meta charset=utf-8><style>${BASE}body{width:1170px;height:2532px}</style>${foil(html)}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}.png` }); await p.close(); };
  await W("wallpaper-angels", wp("Jumu'ah", "Arrive early.<br>The angels<br>are writing.", "Sahih al-Bukhari 3211"));
  await W("wallpaper-yaqeen", wp("The name", "Yaqeen.<br>Certainty.", "", "يقين"));
  await W("wallpaper-call", wp("Surah Al-Jumu'ah 62:9", "When the call<br>is made, go.", "Surah Al-Jumu'ah"));
  await b.close(); console.log("done"); })();
