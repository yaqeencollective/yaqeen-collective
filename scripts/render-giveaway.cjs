/* First-giveaway poster set (founder, 30 Dec 2026): two winners, a Yaqeen shemagh and a Yaqeen kufi, entries close Sunday 17 January 21:00 UK.
   Three compositions in the three permitted colourways (black, ivory, charcoal), flat gold, Inter, no gradients. Feed 1080x1350 and Story 1080x1920.
   Run: node scripts/render-giveaway.cjs */
const { fs, chromium, top, foot, shot } = require("./lib/cream.cjs");
const out = "public/media/community/giveaway"; fs.mkdirSync(out, { recursive: true });
const CLOSE = "Entries close Sunday 17 January, 21:00 UK";
const W = (s) => `font-weight:700;letter-spacing:-.06em;${s}`;
const wrap = (story, y1, y2, inner) => `<div style="position:absolute;left:84px;right:84px;top:${story ? y2 : y1}px">${inner}</div>`;

const img = (f) => "data:image/jpeg;base64," + fs.readFileSync(`public/media/community/giveaway/${f}`).toString("base64");
const SH = img("prize-shemagh.jpg"), KU = img("prize-kufi.jpg");
const tile = (src, label, w, h) => `<div style="width:${w}px"><div style="width:${w}px;height:${h}px;background:#1a1917 url(${src}) center ${label === "Kufi" ? "28%" : "22%"}/cover no-repeat"></div><div class=h style="${W("font-size:46px;margin-top:16px;line-height:1")}">${label}</div></div>`;
const NOTE = "Designs shown are examples";

// 1. Black: the headline poster, both prizes shown.
const win = (h) => { const s = h > 1500; const tw = 440, th = s ? 560 : 380; return `${top("The Yaqeen WhatsApp Channel")}${wrap(s, 215, 330, `<div class=k style="font-size:34px">The first giveaway</div>
<div class=h style="${W(`font-size:${s ? 190 : 150}px;line-height:.92;margin-top:${s ? 36 : 22}px`)}">Win a <em>shemagh</em><br>or a kufi.</div>
<div style="display:flex;gap:32px;margin-top:${s ? 64 : 40}px">${tile(SH, "Shemagh", tw, th)}${tile(KU, "Kufi", tw, th)}</div>
<div style="display:flex;align-items:center;gap:20px;margin-top:${s ? 52 : 30}px"><span style="display:inline-flex;align-items:center;height:70px;padding:0 36px;border-radius:999px;background:#EFE6D2;color:#0B0A09;font-size:28px;font-weight:650;letter-spacing:-.015em">Free to enter</span><span style="font-size:27px;color:#b3a88f;letter-spacing:-.01em">${CLOSE}</span></div>`)}${foot(s ? 96 : 44, NOTE, "Follow the WhatsApp Channel · link in bio")}`; };

// 2. Ivory: the 100 poster, ink black, with the three steps in a band.
const hundred = (h) => { const s = h > 1500, y = s ? 1260 : 905; return `<!--light-->${top("Yaqeen Collective")}${wrap(s, 215, 330, `<div class=k style="font-size:34px;color:#0B0A09">Be one of the first</div><div class=h style="${W(`font-size:${s ? 600 : 480}px;line-height:.8;margin-top:${s ? 36 : 22}px;color:#0B0A09`)}">100</div><div class=h style="${W(`font-size:${s ? 104 : 90}px;margin-top:${s ? 46 : 30}px;white-space:nowrap;color:#0B0A09`)}">on the Channel.</div>`)}
<div style="position:absolute;left:0;right:0;top:${y}px;bottom:0;background:#0B0A09;color:#F1E8D3"><div style="position:absolute;left:84px;right:84px;top:${s ? 84 : 52}px;display:grid;grid-template-columns:repeat(3,1fr);gap:34px">${[["01", "Follow the Channel"], ["02", "Join the email community"], ["03", "DM us community ✅"]].map(([n, t]) => `<div style="border-top:2px solid #C2A15B;padding-top:22px"><div style="font-size:26px;color:#C2A15B;font-weight:650">${n}</div><div style="font-size:${s ? 40 : 34}px;line-height:1.12;letter-spacing:-.035em;font-weight:650;margin-top:12px">${t}</div></div>`).join("")}</div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 96 : 46}px;font-size:26px;color:#b3a88f;letter-spacing:-.01em">Two winners: a shemagh and a kufi. Free. ${CLOSE}.</div></div>`; };

// 3. Charcoal: the two prizes, numbered, each with its photograph.
const two = (h) => { const s = h > 1500; const ph = s ? 330 : 250; const prize = (n, t, sub, src) => `<div style="border-top:2px solid rgba(239,230,210,.22);padding:${s ? 34 : 26}px 0;display:flex;align-items:center;gap:30px"><span style="font-size:34px;color:#C2A15B;font-weight:700;width:56px">${n}</span><div style="flex:1"><div class=h style="${W(`font-size:${s ? 150 : 124}px;line-height:.9`)}">${t}</div><div style="font-size:30px;color:#b3a88f;margin-top:8px;letter-spacing:-.01em">${sub}</div></div><div style="width:${ph}px;height:${ph}px;background:#1a1917 url(${src}) center ${t === "Kufi" ? "28%" : "22%"}/cover no-repeat"></div></div>`;
  return `<!--stone-->${top("The first giveaway")}${wrap(s, 215, 340, `<div class=h style="${W(`font-size:${s ? 150 : 124}px;line-height:.9;margin-bottom:${s ? 60 : 38}px`)}">Two winners.<br><em>Two gifts.</em></div>${prize("01", "Shemagh", "Our Yaqeen shemagh", SH)}${prize("02", "Kufi", "Our Yaqeen kufi", KU)}<div style="border-top:2px solid rgba(239,230,210,.22);padding-top:28px;font-size:29px;color:#b3a88f;letter-spacing:-.01em">Free to enter. ${CLOSE}.</div>`)}${foot(s ? 96 : 56, NOTE, "Link in bio")}`; };

(async () => { const b = await chromium.launch(); for (const [tag, h] of [["feed", 1350], ["story", 1920]]) { await shot(b, out, `${tag}-win`, h, win(h)); await shot(b, out, `${tag}-100`, h, hundred(h)); await shot(b, out, `${tag}-two`, h, two(h)); } await b.close(); console.log("done"); })();
