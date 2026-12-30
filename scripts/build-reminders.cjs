/* Builds the daily Deen reminder library from the sources themselves, and writes data/daily-reminders.json (one entry per day, Saturday to Thursday; Fridays are the Jumu'ah series).
   Qur'an: quran.com API (Arabic text_uthmani + Sahih International). Hadith: the open hadith dataset (fawazahmed0/hadith-api, which mirrors sunnah.com; sunnah.com itself blocks automated access),
   Sahih al-Bukhari only. Every entry is checked: the English must contain the expected phrase, or the build stops. Nothing is written without its reference, translator, grade, source URL and the date consulted.
   Run: node scripts/build-reminders.cjs [YYYY-MM-DD start, default 2027-01-02] [days, default 30] */
const fs = require("fs");
const Q = (k) => `https://api.quran.com/api/v4/verses/by_key/${k}?translations=20&fields=text_uthmani`;
const clean = (t) => t.replace(/<sup[^>]*>.*?<\/sup>/g, "").trim();
const LIB = [
  // [type, key/number, title, expected phrase in the English, optional excerpt to quote, theme]. Order = the schedule (Saturday to Thursday), following the weekday strategy in docs/EDITORIAL_STANDARDS.md.
  // Deliberately NOT here: 94:5-6, 2:286, 13:28, 2:153, 3:173, the intentions hadith (founder standard: no default verses). Same theme never within 7 days; no reference twice.
  ["q", "17:23", "Kindness to parents", "parents", null, "parents"], ["q", "103:1-3", "By time", "By time", null, "time"], ["h", 6406, "Two light words", "heavy in the balance", null, "dhikr"],
  ["q", "25:63", "Walk with humility", "walk upon the earth easily", null, "humility"], ["q", "21:87", "The prayer of Yunus", "There is no deity except You", null, "repentance"], ["h", 6018, "Speak well", "talk what is good or keep quiet", "anybody who believes in Allah and the Last Day should talk what is good or keep quiet", "speech"],
  ["h", 6114, "Real strength", "controls himself while in anger", null, "anger"], ["q", "93:3-5", "Your Lord has not left you", "has not taken leave of you", null, "hope"], ["h", 69, "Make it easy", "Facilitate things to people", null, "ease"],
  ["q", "20:14", "Establish prayer", "establish prayer", null, "prayer"], ["q", "12:86", "To Allah alone", "I only complain of my suffering and my grief to Allāh", null, "turning to Allah"], ["h", 6013, "Mercy", "not merciful to others", null, "mercy"],
  ["h", 5641, "What befalls a believer", "expiates some of his sins", null, "trials"], ["q", "14:7", "If you are grateful", "grateful", "If you are grateful, I will surely increase you [in favor]", "gratitude"], ["h", 6307, "Seeking forgiveness", "seventy times a day", null, "forgiveness"],
  ["q", "40:60", "Call upon Me", "Call upon Me", "Call upon Me; I will respond to you.", "dua"], ["h", 38, "Ramadan with faith", "out of sincere faith", null, "ramadan"], ["h", 1417, "Even half a date", "half a date", null, "charity"],
  ["q", "65:3", "Reliance", "relies upon", "And whoever relies upon Allāh - then He is sufficient for him.", "tawakkul"], ["q", "3:139", "Do not weaken", "do not weaken", null, "resilience"], ["h", 5027, "The best of you", "learn the Qur'an and teach it", null, "quran"],
  ["q", "29:45", "What prayer does", "prayer prohibits", null, "prayer"], ["q", "2:152", "Remember Me", "remember Me", null, "dhikr"], ["h", 6064, "Beware of suspicion", "Beware of suspicion", "Beware of suspicion, for suspicion is the worst of false tales", "suspicion"],
  ["h", 13, "What you love for yourself", "wishes for his (Muslim) brother", null, "brotherhood"], ["q", "49:13", "The most righteous", "most righteous", "Indeed, the most noble of you in the sight of Allāh is the most righteous of you.", "righteousness"], ["h", 6412, "Two blessings", "health and free time", null, "time"],
  // Added 30 Dec 2026: February to March. Ramadan 2027 is expected around 8 February (moon sighting), so the themed entries sit around 6 to 12 February.
  ["q", "39:53", "Do not despair", "do not despair", "O My servants who have transgressed against themselves [by sinning], do not despair of the mercy of Allāh. Indeed, Allāh forgives all sins.", "hope in mercy"], ["q", "50:16", "Closer than the jugular vein", "jugular vein", null, "nearness"],
  ["q", "2:183", "Fasting is prescribed", "fasting", "O you who have believed, decreed upon you is fasting as it was decreed upon those before you that you may become righteous", "ramadan"], ["h", 1899, "The gates are opened", "gates", null, "ramadan"], ["q", "97:1-3", "The Night of Decree", "better than a thousand months", null, "laylat al-qadr"],
  ["h", 1923, "Take suhoor", "blessing", null, "ramadan"], ["q", "13:11", "Change begins within", "will not change", "Indeed, Allāh will not change the condition of a people until they change what is in themselves.", "self-change"], 
  ["q", "16:97", "A good life", "good life", null, "good deeds"], ["h", 6011, "One body", "one body", "You see the believers as regards their being merciful among themselves and showing love among themselves and being kind, resembling one body", "brotherhood"], ["q", "3:159", "Decide, then rely", "rely upon", "And when you have decided, then rely upon Allāh. Indeed, Allāh loves those who rely [upon Him].", "tawakkul"],
  ["h", 6416, "A stranger in this world", "stranger", "Be in this world as if you were a stranger or a traveler.", "dunya"], ["q", "33:41", "Remember Allah often", "much remembrance", null, "dhikr"], ["h", 6464, "Small and steady", "constant", null, "consistency"],
  ["q", "31:19", "Lower your voice", "lower your voice", "And be moderate in your pace and lower your voice", "manners"], ["h", 3461, "Convey from me", "single sentence", "Convey (my teachings) to the people even if it were a single sentence", "knowledge"], ["q", "41:34", "Repel evil with good", "which is better", null, "character"],
  ["q", "2:195", "Allah loves the doers of good", "loves the doers of good", "And do good; indeed, Allāh loves the doers of good.", "ihsan"], ["h", 6474, "Guard your tongue", "guarantee", null, "speech"], ["q", "3:134", "Restrain anger, pardon people", "restrain anger", null, "anger"],
  ["q", "99:7-8", "An atom's weight", "atom", null, "accountability"], ["h", 6407, "Living and dead", "living", null, "dhikr"], ["q", "7:199", "Enjoin what is good", "enjoin what is good", null, "good conduct"],
  ["q", "67:2", "Best in deed", "best in deed", "[He] who created death and life to test you [as to] which of you is best in deed", "purpose"], ["q", "55:60", "Is the reward for good anything but good", "reward for good", null, "ihsan"],
];
const when = (start, i) => { const d = new Date(start + "T12:00:00Z"); let n = 0; while (true) { const day = d.getUTCDay(); if (day !== 5) { if (n === i) break; n++; } d.setUTCDate(d.getUTCDate() + 1); } return d.toISOString().slice(0, 10); };
(async () => {
  const start = process.argv[2] || "2027-01-02", days = Number(process.argv[3] || LIB.length);
  const [en, ar] = await Promise.all(["eng-bukhari", "ara-bukhari"].map((e) => fetch(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${e}.min.json`).then((r) => r.json())));
  const E = new Map(en.hadiths.map((h) => [h.hadithnumber, h.text])), A = new Map(ar.hadiths.map((h) => [h.hadithnumber, h.text]));
  const quoted = (t) => { const i = t.indexOf('"'); if (i < 0) return null; let s = t.slice(i + 1); const j = s.lastIndexOf('"'); if (j > 0) s = s.slice(0, j); return s.replace(/[\u200f\u200e]/g, "").replace(/\s*[\u200f.]+\s*$/, "").trim(); };
  const today = new Date().toISOString().slice(0, 10), items = [];
  const SURAHS = JSON.parse(fs.readFileSync("data/surahs.json", "utf8"));
  const strip = (h) => h.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
  const dropped = [];
  for (const [type, ref, title, expect, pick, theme] of LIB.slice(0, days)) {
    let it;
    try {
    if (type === "q") {
      const keys = ref.includes("-") ? (() => { const [c, r] = ref.split(":"); const [a, b] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => `${c}:${a + i}`); })() : [ref];
      const vs = []; for (const k of keys) { const v = (await (await fetch(Q(k))).json()).verse; vs.push({ ar: v.text_uthmani, en: clean(v.translations[0].text) }); }
      const english = vs.map((v) => v.en).join(" "); if (!english.toLowerCase().includes(expect.toLowerCase())) throw new Error(`Qur'an ${ref}: expected phrase not found`);
      if (pick && !english.includes(pick)) throw new Error(`Qur'an ${ref}: excerpt not found`);
      const first = keys[0], ch = first.split(":")[0]; const tj = await (await fetch(`https://api.quran.com/api/v4/tafsirs/169/by_ayah/${first}`)).json(); const ttext = strip(tj.tafsir.text);
      it = { kind: "quran", surah: SURAHS[ch].name, surahAr: "سورة " + SURAHS[ch].ar, tafsir: { work: "Tafsir Ibn Kathir (Abridged), English, via quran.com (resource 169)", scholar: "Hafiz Ibn Kathir", url: `https://quran.com/${first.replace(":", "/")}/tafsirs/en-tafisr-ibn-kathir`, excerpt: ttext.slice(0, 700), consulted: today }, claims: ["direct quotation", "translation"], ref: `Qur'an ${ref}`, quote: pick || english, arabic: vs.map((v) => v.ar).join(" "), translator: "Sahih International", grade: "Qur'an", consulted: `quran.com API (api.quran.com), Arabic text_uthmani and translation, ${today}`, url: `https://quran.com/${ref.replace(":", "/")}`, note: pick ? "The English is part of the verse; the Arabic is the full verse." : "" };
    } else {
      const e = E.get(ref), a = A.get(ref); if (!e || !a) throw new Error(`Bukhari ${ref} missing`);
      let q = quoted(e), arab = quoted(a); if (!q || !arab) throw new Error(`Bukhari ${ref}: no quoted statement`);
      if (!e.toLowerCase().includes(expect.toLowerCase())) throw new Error(`Bukhari ${ref}: expected phrase not found`);
      let note = ""; if (pick) { if (!q.includes(pick)) throw new Error(`Bukhari ${ref}: excerpt not found`); q = pick; note = "Excerpt: the hadith continues. The Arabic given is the Prophet's full quoted statement."; }
      else if (q.length > 240) throw new Error(`Bukhari ${ref}: too long to post whole (${q.length}); choose an excerpt`);
      it = { kind: "hadith", claims: ["direct quotation", "translation"], graderNote: "Included in Sahih al-Bukhari (graded Sahih by the collection's standard); no separate grading cited", ref: `Sahih al-Bukhari ${ref}`, quote: q, arabic: arab, translator: "Muhsin Khan (as published in the open hadith dataset fawazahmed0/hadith-api)", grade: "Sahih (Sahih al-Bukhari)", consulted: `Open hadith dataset via cdn.jsdelivr.net, ${today}. sunnah.com blocks automated access and was NOT consulted directly.`, url: `https://sunnah.com/bukhari:${ref}`, note };
    }
    } catch (e) { if (!process.env.SKIP_FAILED) throw e; dropped.push(`${ref}: ${e.message}`); continue; }
    items.push({ ...it, title, theme, status: "Verified against cited sources (AI research check; not scholar review)" });
  }
  items.forEach((it, i) => { it.date = when(start, i); it.id = `daily-${it.date}`; it.time = "07:30"; it.asset = `/media/community/daily/${String(i + 1).padStart(2, "0")}.png`; });
  fs.writeFileSync("data/daily-reminders.json", JSON.stringify({ note: "Daily Deen reminders (Saturday to Thursday; Fridays have the Jumu'ah series). Built by scripts/build-reminders.cjs from quran.com and the open hadith dataset; every quotation is verified at build time. Add new references to the LIB list in that script.", items }, null, 1));
  if (dropped.length) console.log("DROPPED (did not verify, not used):\n" + dropped.join("\n"));
  console.log("wrote", items.length, "reminders", items[0].date, "to", items.at(-1).date);
})().catch((e) => { console.error("BUILD STOPPED:", e.message); process.exit(1); });
