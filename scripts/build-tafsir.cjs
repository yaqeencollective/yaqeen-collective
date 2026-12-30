/* Fetches the tafsir consulted for every Qur'an ayah cited anywhere in the content data (Ibn Kathir (Abridged), English, via quran.com tafsir 169) into data/tafsir-cache.json,
   so every Qur'an item shows the tafsir it was checked against. Run: node scripts/build-tafsir.cjs */
const fs = require("fs");
const files = ["data/whatsapp-plan.json", "data/content-join.json", "data/jumuah-emails.json", "data/daily-reminders.json", "data/carousels.json"];
const keys = new Set(); for (const f of files) for (const m of fs.readFileSync(f, "utf8").matchAll(/Qur'an (\d+):(\d+)/g)) keys.add(`${m[1]}:${m[2]}`);
const strip = (h) => h.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
(async () => { const out = {}, today = new Date().toISOString().slice(0, 10);
  for (const k of [...keys].sort()) { const r = await fetch(`https://api.quran.com/api/v4/tafsirs/169/by_ayah/${k}`); if (!r.ok) { console.log("no tafsir", k); continue; }
    const t = strip((await r.json()).tafsir.text); out[k] = { work: "Tafsir Ibn Kathir (Abridged), English, via quran.com (resource 169)", scholar: "Hafiz Ibn Kathir", url: `https://quran.com/${k.replace(":", "/")}/tafsirs/en-tafisr-ibn-kathir`, excerpt: t.slice(0, 700), consulted: today }; }
  fs.writeFileSync("data/tafsir-cache.json", JSON.stringify(out, null, 1)); console.log("tafsir for", Object.keys(out).length, "ayat"); })();
