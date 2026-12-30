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
const CLOSE_L = "Entries close Sunday 17 January · 21:00 UK";
const photo = (src, w, h, pos) => `<div style="width:${w}px;height:${h}px;background:#14130f url(${src}) ${pos}/cover no-repeat"></div>`;
const split = (ph) => `<div style="position:absolute;left:0;right:0;top:0;display:flex">${photo(SH, 540, ph, "center 20%")}${photo(KU, 540, ph, "center 30%")}</div>`;
const tag = (n, t, y, x) => `<div style="position:absolute;left:${x}px;top:${y}px;font-size:30px;font-weight:650;letter-spacing:-.02em;color:#F1E8D3"><span style="color:#C2A15B;margin-right:14px">${n}</span>${t}</div>`;

// 1. Black: photographs edge to edge, the headline below.
const win = (h) => { const s = h > 1500, ph = s ? 1060 : 740, y = ph;
  return `${split(ph)}${tag("01", "Shemagh", ph - 80, 60)}${tag("02", "Kufi", ph - 80, 600)}
<div style="position:absolute;left:84px;right:84px;top:${y + (s ? 90 : 54)}px"><div class=k style="font-size:${s ? 32 : 28}px;font-weight:560">The first giveaway · Free to enter</div>
<div class=h style="font-weight:680;letter-spacing:-.05em;font-size:${s ? 128 : 100}px;line-height:.98;margin-top:${s ? 26 : 16}px">Win a <em>shemagh</em><br>or a kufi.</div>
<div style="font-size:${s ? 32 : 26}px;color:#b3a88f;margin-top:${s ? 36 : 22}px;letter-spacing:-.01em">${CLOSE_L}</div></div>${foot(s ? 96 : 40, "Designs shown are examples", "Follow the WhatsApp Channel · link in bio")}`; };

// 2. Ivory: the 100 poster, ink black, with the three steps in a band.
const hundred = (h) => { const s = h > 1500, y = s ? 1260 : 905; return `<!--light-->${top("Yaqeen Collective")}${wrap(s, 215, 330, `<div class=k style="font-size:34px;color:#0B0A09">Be one of the first</div><div class=h style="${W(`font-size:${s ? 600 : 480}px;line-height:.8;margin-top:${s ? 36 : 22}px;color:#0B0A09`)}">100</div><div class=h style="${W(`font-size:${s ? 104 : 90}px;margin-top:${s ? 46 : 30}px;white-space:nowrap;color:#0B0A09`)}">on the Channel.</div>`)}
<div style="position:absolute;left:0;right:0;top:${y}px;bottom:0;background:#0B0A09;color:#F1E8D3"><div style="position:absolute;left:84px;right:84px;top:${s ? 84 : 52}px;display:grid;grid-template-columns:repeat(3,1fr);gap:34px">${[["01", "Follow the Channel"], ["02", "Join the email community"], ["03", "DM us community ✅"]].map(([n, t]) => `<div style="border-top:2px solid #C2A15B;padding-top:22px"><div style="font-size:26px;color:#C2A15B;font-weight:650">${n}</div><div style="font-size:${s ? 40 : 34}px;line-height:1.12;letter-spacing:-.035em;font-weight:650;margin-top:12px">${t}</div></div>`).join("")}</div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 96 : 46}px;font-size:26px;color:#b3a88f;letter-spacing:-.01em">Two winners: a shemagh and a kufi. Free. ${CLOSE}.</div></div>`; };

// 3. Charcoal: headline first, then the two prizes side by side, edge to edge.
const two = (h) => { const s = h > 1500, ph = s ? 1000 : 600, y = s ? 560 : 480;
  return `<!--stone-->${top("The first giveaway")}<div style="position:absolute;left:84px;right:84px;top:${s ? 235 : 215}px"><div class=h style="font-weight:680;letter-spacing:-.05em;font-size:${s ? 150 : 118}px;line-height:.94">Two winners.<br><em>Two gifts.</em></div></div>
<div style="position:absolute;left:0;right:0;top:${y}px;display:flex">${photo(SH, 540, ph, "center 20%")}${photo(KU, 540, ph, "center 30%")}</div>${tag("01", "Shemagh", y + ph - 80, 60)}${tag("02", "Kufi", y + ph - 80, 600)}
<div style="position:absolute;left:84px;right:84px;top:${y + ph + (s ? 56 : 36)}px;font-size:${s ? 32 : 27}px;color:#b3a88f;letter-spacing:-.01em">Free to enter. ${CLOSE}.</div>${foot(s ? 96 : 40, "Designs shown are examples", "Link in bio")}`; };

(async () => { const b = await chromium.launch(); for (const [tag, h] of [["feed", 1350], ["story", 1920]]) { await shot(b, out, `${tag}-win`, h, win(h)); await shot(b, out, `${tag}-100`, h, hundred(h)); await shot(b, out, `${tag}-two`, h, two(h)); } await b.close(); console.log("done"); })();
