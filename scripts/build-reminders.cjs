/* Builds the daily Deen reminder library from the sources themselves, and writes data/daily-reminders.json (one entry per day, Saturday to Thursday; Fridays are the Jumu'ah series).
   Qur'an: quran.com API (Arabic text_uthmani + Sahih International). Hadith: the open hadith dataset (fawazahmed0/hadith-api, which mirrors sunnah.com; sunnah.com itself blocks automated access),
   Sahih al-Bukhari only. Every entry is checked: the English must contain the expected phrase, or the build stops. Nothing is written without its reference, translator, grade, source URL and the date consulted.
   Run: node scripts/build-reminders.cjs [YYYY-MM-DD start, default 2027-01-02] [days, default 30] */
const fs = require("fs");
const Q = (k) => `https://api.quran.com/api/v4/verses/by_key/${k}?translations=20&fields=text_uthmani`;
const clean = (t) => t.replace(/<sup[^>]*>.*?<\/sup>/g, "").trim();
const LIB = [
  // [type, key/number, title, expected phrase in the English, optional excerpt of the English to quote]
  ["q", "2:152", "Remember Me", "remember Me"], ["h", 5027, "The best of you", "learn the Qur'an and teach it"], ["q", "13:28", "Where hearts find rest", "hearts are assured", "Unquestionably, by the remembrance of Allāh hearts are assured."],
  ["h", 6114, "Real strength", "controls himself while in anger"], ["h", 6412, "Two blessings", "health and free time"], ["q", "65:3", "Reliance", "relies upon", "And whoever relies upon Allāh - then He is sufficient for him."],
  ["h", 13, "What you love for yourself", "wishes for his (Muslim) brother"], ["h", 6013, "Mercy", "not merciful to others"], ["h", 69, "Make it easy", "Facilitate things to people"], ["q", "3:139", "Do not weaken", "do not weaken"], ["h", 6018, "Speak well", "talk what is good or keep quiet", "anybody who believes in Allah and the Last Day should talk what is good or keep quiet"],
  ["q", "2:153", "Patience and prayer", "patience and prayer"], ["h", 1417, "Even half a date", "half a date"], ["q", "20:14", "Establish prayer", "establish prayer"], ["h", 6307, "Seeking forgiveness", "seventy times a day"],
  ["q", "3:173", "Sufficient for us", "Sufficient for us is Allāh", "Sufficient for us is Allāh, and [He is] the best Disposer of affairs."], ["h", 38, "Ramadan with faith", "out of sincere faith"], ["q", "40:60", "Call upon Me", "Call upon Me", "Call upon Me; I will respond to you."],
  ["h", 6406, "Two light words", "heavy in the balance"], ["q", "14:7", "If you are grateful", "grateful", "If you are grateful, I will surely increase you [in favor]"], ["h", 5641, "What befalls a believer", "expiates some of his sins"],
  ["q", "93:3-5", "Your Lord has not left you", "has not taken leave of you"], ["h", 6407, "The living and the dead", "living creature compared to a dead one"], ["q", "49:13", "The most righteous", "most righteous", "Indeed, the most noble of you in the sight of Allāh is the most righteous of you."],
  ["q", "103:1-3", "By time", "By time"], ["h", 6064, "Beware of suspicion", "Beware of suspicion", "Beware of suspicion, for suspicion is the worst of false tales"], ["q", "33:41-42", "Remember Allah often", "remember Allāh with much remembrance"],
];
const when = (start, i) => { const d = new Date(start + "T12:00:00Z"); let n = 0; while (true) { const day = d.getUTCDay(); if (day !== 5) { if (n === i) break; n++; } d.setUTCDate(d.getUTCDate() + 1); } return d.toISOString().slice(0, 10); };
(async () => {
  const start = process.argv[2] || "2027-01-02", days = Number(process.argv[3] || LIB.length);
  const [en, ar] = await Promise.all(["eng-bukhari", "ara-bukhari"].map((e) => fetch(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${e}.min.json`).then((r) => r.json())));
  const E = new Map(en.hadiths.map((h) => [h.hadithnumber, h.text])), A = new Map(ar.hadiths.map((h) => [h.hadithnumber, h.text]));
  const quoted = (t) => { const i = t.indexOf('"'); if (i < 0) return null; let s = t.slice(i + 1); const j = s.lastIndexOf('"'); if (j > 0) s = s.slice(0, j); return s.replace(/[\u200f\u200e]/g, "").replace(/\s*[\u200f.]+\s*$/, "").trim(); };
  const today = new Date().toISOString().slice(0, 10), items = [];
  for (const [type, ref, title, expect, pick] of LIB.slice(0, days)) {
    let it;
    if (type === "q") {
      const keys = ref.includes("-") ? (() => { const [c, r] = ref.split(":"); const [a, b] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => `${c}:${a + i}`); })() : [ref];
      const vs = []; for (const k of keys) { const v = (await (await fetch(Q(k))).json()).verse; vs.push({ ar: v.text_uthmani, en: clean(v.translations[0].text) }); }
      const english = vs.map((v) => v.en).join(" "); if (!english.toLowerCase().includes(expect.toLowerCase())) throw new Error(`Qur'an ${ref}: expected phrase not found`);
      if (pick && !english.includes(pick)) throw new Error(`Qur'an ${ref}: excerpt not found`);
      it = { kind: "quran", ref: `Qur'an ${ref}`, quote: pick || english, arabic: vs.map((v) => v.ar).join(" "), translator: "Sahih International", grade: "Qur'an", consulted: `quran.com API (api.quran.com), Arabic text_uthmani and translation, ${today}`, url: `https://quran.com/${ref.replace(":", "/")}`, note: pick ? "The English is part of the verse; the Arabic is the full verse." : "" };
    } else {
      const e = E.get(ref), a = A.get(ref); if (!e || !a) throw new Error(`Bukhari ${ref} missing`);
      let q = quoted(e), arab = quoted(a); if (!q || !arab) throw new Error(`Bukhari ${ref}: no quoted statement`);
      if (!e.toLowerCase().includes(expect.toLowerCase())) throw new Error(`Bukhari ${ref}: expected phrase not found`);
      let note = ""; if (pick) { if (!q.includes(pick)) throw new Error(`Bukhari ${ref}: excerpt not found`); q = pick; note = "Excerpt: the hadith continues. The Arabic given is the Prophet's full quoted statement."; }
      else if (q.length > 240) throw new Error(`Bukhari ${ref}: too long to post whole (${q.length}); choose an excerpt`);
      it = { kind: "hadith", ref: `Sahih al-Bukhari ${ref}`, quote: q, arabic: arab, translator: "Muhsin Khan (as published in the open hadith dataset fawazahmed0/hadith-api)", grade: "Sahih (Sahih al-Bukhari)", consulted: `Open hadith dataset via cdn.jsdelivr.net, ${today}. sunnah.com blocks automated access and was NOT consulted directly.`, url: `https://sunnah.com/bukhari:${ref}`, note };
    }
    items.push({ ...it, title });
  }
  items.forEach((it, i) => { it.date = when(start, i); it.id = `daily-${it.date}`; it.time = "07:30"; it.asset = `/media/community/daily/${String(i + 1).padStart(2, "0")}.png`; });
  fs.writeFileSync("data/daily-reminders.json", JSON.stringify({ note: "Daily Deen reminders (Saturday to Thursday; Fridays have the Jumu'ah series). Built by scripts/build-reminders.cjs from quran.com and the open hadith dataset; every quotation is verified at build time. Add new references to the LIB list in that script.", items }, null, 1));
  console.log("wrote", items.length, "reminders", items[0].date, "to", items.at(-1).date);
})().catch((e) => { console.error("BUILD STOPPED:", e.message); process.exit(1); });
