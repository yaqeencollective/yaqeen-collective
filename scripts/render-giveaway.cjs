/* First-giveaway poster set (founder, 30 Dec 2026): two winners, a Yaqeen shemagh and a Yaqeen kufi, entries close Sunday 17 January 21:00 UK.
   Three compositions in the three permitted colourways (black, ivory, charcoal), flat gold, Inter, no gradients. Feed 1080x1350 and Story 1080x1920.
   Run: node scripts/render-giveaway.cjs */
const { fs, chromium, top, foot, shot } = require("./lib/cream.cjs");
const out = "public/media/community/giveaway"; fs.mkdirSync(out, { recursive: true });
const CLOSE = "Entries close Sunday 17 January, 21:00 UK";
const W = (s) => `font-weight:700;letter-spacing:-.06em;${s}`;
const wrap = (story, y1, y2, inner) => `<div style="position:absolute;left:84px;right:84px;top:${story ? y2 : y1}px">${inner}</div>`;

const img = (f) => "data:image/png;base64," + fs.readFileSync(`public/media/community/giveaway/${f}`).toString("base64");
const SHW = img("cut-shemagh-white.png"), KUW = img("cut-kufi-white.png"), SHB = img("cut-shemagh-black.png"), KUB = img("cut-kufi-black.png");
const CLOSE_L = "Entries close Sunday 17 January · 21:00 UK";
// Cut-outs sit directly on the flat poster colour and run off the bottom edge, so there is no frame, tile or visible background.
const cut = (src, left, w, bottom) => `<img src="${src}" style="position:absolute;left:${left}px;bottom:${bottom}px;width:${w}px;height:auto">`;

// 1. Black: white shemagh and white kufi, standing on the poster itself.
const win = (h) => { const s = h > 1500;
  return `${top("The Yaqeen WhatsApp Channel")}<div style="position:absolute;left:84px;right:84px;top:${s ? 235 : 222}px"><div class=k style="font-size:${s ? 32 : 28}px;font-weight:560">The first giveaway · Free to enter</div>
<div class=h style="font-weight:680;letter-spacing:-.05em;font-size:${s ? 168 : 120}px;line-height:.95;margin-top:${s ? 28 : 18}px">Win a<br><em>shemagh</em><br>or a kufi.</div></div>
${cut(SHW, s ? 20 : 30, s ? 520 : 440, s ? -30 : -40)}${cut(KUW, s ? 540 : 510, s ? 520 : 440, s ? -60 : -70)}
<div style="position:absolute;left:84px;bottom:${s ? 330 : 250}px;font-size:${s ? 28 : 23}px;color:#b3a88f;letter-spacing:-.01em;line-height:1.4;max-width:300px;display:none">${CLOSE_L}</div>
<div style="position:absolute;${s ? "left:84px;top:800px;text-align:left" : "right:84px;top:510px;text-align:right"};font-size:${s ? 28 : 24}px;color:#b3a88f;letter-spacing:-.01em;line-height:1.45">Two winners · Free to enter<br>${CLOSE_L}<br>Link in bio · designs shown are examples</div>`; };

// 2. Ivory: the 100 poster, ink black, with the three steps in a band.
const hundred = (h) => { const s = h > 1500, y = s ? 1260 : 905; return `<!--light-->${top("Yaqeen Collective")}${wrap(s, 215, 330, `<div class=k style="font-size:34px;color:#0B0A09">Be one of the first</div><div class=h style="${W(`font-size:${s ? 600 : 480}px;line-height:.8;margin-top:${s ? 36 : 22}px;color:#0B0A09`)}">100</div><div class=h style="${W(`font-size:${s ? 104 : 90}px;margin-top:${s ? 46 : 30}px;white-space:nowrap;color:#0B0A09`)}">on the Channel.</div>`)}
<div style="position:absolute;left:0;right:0;top:${y}px;bottom:0;background:#0B0A09;color:#F1E8D3"><div style="position:absolute;left:84px;right:84px;top:${s ? 84 : 52}px;display:grid;grid-template-columns:repeat(3,1fr);gap:34px">${[["01", "Follow the Channel"], ["02", "Join the email community"], ["03", "DM us community ✅"]].map(([n, t]) => `<div style="border-top:2px solid #C2A15B;padding-top:22px"><div style="font-size:26px;color:#C2A15B;font-weight:650">${n}</div><div style="font-size:${s ? 40 : 34}px;line-height:1.12;letter-spacing:-.035em;font-weight:650;margin-top:12px">${t}</div></div>`).join("")}</div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 96 : 46}px;font-size:26px;color:#b3a88f;letter-spacing:-.01em">Two winners: a shemagh and a kufi. Free. ${CLOSE}.</div></div>`; };

// 3. Ivory: black shemagh and black kufi, two winners, two gifts.
const two = (h) => { const s = h > 1500;
  return `<!--light-->${top("The first giveaway")}<div style="position:absolute;left:84px;right:84px;top:${s ? 235 : 222}px"><div class=h style="font-weight:680;letter-spacing:-.05em;font-size:${s ? 168 : 128}px;line-height:.94;color:#0B0A09">Two winners.<br>Two gifts.</div>
<div style="display:flex;gap:70px;margin-top:${s ? 44 : 28}px;font-size:${s ? 40 : 32}px;font-weight:650;letter-spacing:-.03em;color:#0B0A09"><span><span style="color:#7a5c22;margin-right:12px">01</span>Shemagh</span><span><span style="color:#7a5c22;margin-right:12px">02</span>Kufi</span></div><div style="margin-top:${s ? 30 : 20}px;font-size:${s ? 28 : 23}px;color:#5b5240;letter-spacing:-.01em;line-height:1.45">Free to enter · ${CLOSE_L}<br>Link in bio · designs shown are examples</div></div>
${cut(SHB, s ? 20 : 30, s ? 520 : 430, s ? -30 : -40)}${cut(KUB, s ? 540 : 510, s ? 520 : 430, s ? -60 : -70)}`; };

(async () => { const b = await chromium.launch(); for (const [tag, h] of [["feed", 1350], ["story", 1920]]) { await shot(b, out, `${tag}-win`, h, win(h)); await shot(b, out, `${tag}-100`, h, hundred(h)); await shot(b, out, `${tag}-two`, h, two(h)); } await b.close(); console.log("done"); })();
