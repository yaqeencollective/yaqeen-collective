/* First-giveaway poster set (founder, 30 Dec 2026): two winners, a Yaqeen shemagh and a Yaqeen kufi, entries close Sunday 17 January 21:00 UK.
   Three compositions in the three permitted colourways (black, ivory, charcoal), flat gold, Inter, no gradients. Feed 1080x1350 and Story 1080x1920.
   Run: node scripts/render-giveaway.cjs */
const { fs, chromium, top, foot, shot } = require("./lib/cream.cjs");
const out = "public/media/community/giveaway"; fs.mkdirSync(out, { recursive: true });
const CLOSE = "Entries close Sunday 17 January, 21:00 UK";
const W = (s) => `font-weight:700;letter-spacing:-.06em;${s}`;
const wrap = (story, y1, y2, inner) => `<div style="position:absolute;left:84px;right:84px;top:${story ? y2 : y1}px">${inner}</div>`;

const CLOSE_L = "Entries close Sunday 17 January · 21:00 UK";
const steps = (s) => `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:34px">${[["01", "Follow the Channel"], ["02", "Join the email community"], ["03", "DM us community ✅"]].map(([n, t]) => `<div style="border-top:2px solid #C2A15B;padding-top:22px"><div style="font-size:26px;color:#C2A15B;font-weight:650">${n}</div><div style="font-size:${s ? 40 : 34}px;line-height:1.12;letter-spacing:-.035em;font-weight:650;margin-top:12px">${t}</div></div>`).join("")}</div>`;

// 1. Black: a giant gold 2, the two prizes, the three steps. Type only.
const win = (h) => { const s = h > 1500;
  return `${top("The Yaqeen WhatsApp Channel")}<div style="position:absolute;left:84px;right:84px;top:${s ? 215 : 175}px"><div class=k style="font-size:34px">The first giveaway · Free to enter</div>
<div style="display:flex;align-items:flex-end;gap:${s ? 44 : 34}px;margin-top:${s ? 20 : 8}px"><div class=h style="font-weight:700;letter-spacing:-.07em;font-size:${s ? 640 : 560}px;line-height:.78;color:#C2A15B"><em>2</em></div><div class=h style="font-weight:700;letter-spacing:-.05em;font-size:${s ? 126 : 112}px;line-height:.92;padding-bottom:${s ? 40 : 26}px">winners.</div></div>
<div class=h style="font-weight:700;letter-spacing:-.055em;font-size:${s ? 176 : 132}px;line-height:.94;margin-top:${s ? 70 : 44}px">A shemagh.<br><em>A kufi.</em></div></div>
<div style="position:absolute;left:84px;right:84px;top:${s ? 1400 : 1040}px">${steps(s)}<div style="font-size:${s ? 30 : 25}px;color:#b3a88f;margin-top:${s ? 44 : 30}px;letter-spacing:-.01em">${CLOSE_L}. Link in bio.</div></div>`; };

// 2. Ivory: the 100 poster, ink black, with the three steps in a band.
const hundred = (h) => { const s = h > 1500, y = s ? 1260 : 905; return `<!--light-->${top("Yaqeen Collective")}${wrap(s, 215, 330, `<div class=k style="font-size:34px;color:#0B0A09">Be one of the first</div><div class=h style="${W(`font-size:${s ? 600 : 480}px;line-height:.8;margin-top:${s ? 36 : 22}px;color:#0B0A09`)}">100</div><div class=h style="${W(`font-size:${s ? 104 : 90}px;margin-top:${s ? 46 : 30}px;white-space:nowrap;color:#0B0A09`)}">on the Channel.</div>`)}
<div style="position:absolute;left:0;right:0;top:${y}px;bottom:0;background:#0B0A09;color:#F1E8D3"><div style="position:absolute;left:84px;right:84px;top:${s ? 84 : 52}px;display:grid;grid-template-columns:repeat(3,1fr);gap:34px">${[["01", "Follow the Channel"], ["02", "Join the email community"], ["03", "DM us community ✅"]].map(([n, t]) => `<div style="border-top:2px solid #C2A15B;padding-top:22px"><div style="font-size:26px;color:#C2A15B;font-weight:650">${n}</div><div style="font-size:${s ? 40 : 34}px;line-height:1.12;letter-spacing:-.035em;font-weight:650;margin-top:12px">${t}</div></div>`).join("")}</div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 96 : 46}px;font-size:26px;color:#b3a88f;letter-spacing:-.01em">Two winners: a shemagh and a kufi. Free. ${CLOSE}.</div></div>`; };

// 3. Charcoal: the prizes as a bold numbered list. Type only.
const two = (h) => { const s = h > 1500; const row = (n, t, sub) => `<div style="border-top:2px solid rgba(239,230,210,.24);padding:${s ? 44 : 30}px 0;display:flex;align-items:baseline;gap:34px"><span style="font-size:34px;color:#C2A15B;font-weight:700;width:60px">${n}</span><div><div class=h style="font-weight:700;letter-spacing:-.06em;font-size:${s ? 196 : 170}px;line-height:.9">${t}</div><div style="font-size:${s ? 34 : 29}px;color:#b3a88f;margin-top:10px;letter-spacing:-.01em">${sub}</div></div></div>`;
  return `<!--stone-->${top("The first giveaway")}<div style="position:absolute;left:84px;right:84px;top:${s ? 235 : 190}px"><div class=h style="font-weight:700;letter-spacing:-.055em;font-size:${s ? 150 : 124}px;line-height:.94;margin-bottom:${s ? 70 : 44}px">Two winners.<br><em>Two gifts.</em></div>${row("01", "Shemagh", "A Yaqeen shemagh")}${row("02", "Kufi", "A Yaqeen kufi")}<div style="border-top:2px solid rgba(239,230,210,.24);padding-top:30px;font-size:${s ? 32 : 27}px;color:#b3a88f;letter-spacing:-.01em">Free to enter. ${CLOSE}. Link in bio.</div></div>`; };

(async () => { const b = await chromium.launch(); for (const [tag, h] of [["feed", 1350], ["story", 1920]]) { await shot(b, out, `${tag}-win`, h, win(h)); await shot(b, out, `${tag}-100`, h, hundred(h)); await shot(b, out, `${tag}-two`, h, two(h)); } await b.close(); console.log("done"); })();
