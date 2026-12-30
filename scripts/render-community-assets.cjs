/* Yaqeen editorial asset renderer (v3). Five distinct directions for reminders and community posts, plus product-led giveaway campaigns.
   Verified Arabic is typeset (Amiri), never generated. Imagery: authentic product photography and the founder's concept photographs, pre-cropped
   in scripts/assets so no baked-in logos or captions show. Run: node scripts/render-community-assets.cjs */
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const plan = JSON.parse(fs.readFileSync("data/whatsapp-plan.json", "utf8"));
const b64 = (f) => fs.readFileSync(f).toString("base64");
const inter = b64("node_modules/@fontsource-variable/inter/files/inter-latin-standard-normal.woff2"), amiri = b64("node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff2");
const mark = "data:image/png;base64," + b64("public/brand/mark-email-gold.png");
const img = (n) => `data:image/jpeg;base64,${b64("scripts/assets/" + n)}`;
const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const BASE = `@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter});font-weight:100 900}@font-face{font-family:Amiri;src:url(data:font/woff2;base64,${amiri})}*{margin:0;box-sizing:border-box}body{font-family:Inter,sans-serif;position:relative;overflow:hidden;-webkit-font-smoothing:antialiased}.ar{font-family:'Noto Naskh Arabic','DejaVu Sans',serif;direction:rtl;text-wrap:balance}h,.h{text-wrap:balance;overflow-wrap:anywhere}.mk{display:block}`;
const doc = (w, h, css, body) => `<!doctype html><meta charset=utf-8><style>${BASE}body{width:${w}px;height:${h}px}${css}</style>${body}`;
const hl = (t, s) => (s ? s : t.length > 70 ? 56 : t.length > 46 ? 68 : t.length > 28 ? 82 : 100);

// A: architectural serenity. A black mihrab niche on a sunlit plaster wall; the light and the cast shadow carry the composition.
const A = (c, w, h, dusk) => doc(w, h, `body{background:${dusk ? "linear-gradient(165deg,#d7dade,#b9bec6)" : "linear-gradient(165deg,#ece3d0,#d3c2a2)"}}
.l1{position:absolute;left:-10%;top:-5%;width:55%;height:120%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,${dusk ? ".22" : ".42"}) 40%,rgba(255,255,255,0));transform:skewX(-14deg)}.l2{position:absolute;left:38%;top:-5%;width:14%;height:120%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.2),rgba(255,255,255,0));transform:skewX(-14deg)}
.n{position:absolute;left:${(w - 760) / 2}px;top:130px;width:760px;height:${h - 130 - 150}px;background:radial-gradient(120% 80% at 50% 0%,#1d1b18,#050505 70%);border-radius:380px 380px 0 0;box-shadow:50px 36px 90px rgba(50,35,10,.5),inset 0 0 0 2px rgba(201,174,120,.35);display:flex;flex-direction:column;align-items:center;text-align:center;padding:92px 70px 70px}
.mk{height:84px}.lab{font-size:21px;letter-spacing:.32em;color:#C9AE78;margin-top:44px}.ar{font-size:${c.arabic && c.arabic.length > 60 ? 48 : 62}px;line-height:1.8;color:#EFE6D2;margin-top:30px}.h{font-size:${hl(c.headline, c.headline.length > 40 ? 50 : 62)}px;line-height:1.12;letter-spacing:-.03em;font-weight:500;color:#F3EEE3;margin-top:auto}.s{font-size:23px;color:#a59c88;margin-top:30px;letter-spacing:.06em}
.f{position:absolute;bottom:62px;left:0;right:0;text-align:center;font-size:19px;letter-spacing:.34em;color:#6c5f45}`,
  `<div class=l1></div><div class=l2></div><div class=n><img class=mk src="${mark}"><div class=lab>${esc(c.label)}</div>${c.arabic ? `<div class=ar>${esc(c.arabic)}</div>` : ""}<div class=h>${esc(c.headline)}</div>${c.source ? `<div class=s>${esc(c.source)}</div>` : ""}</div><div class=f>YAQEEN COLLECTIVE</div>`);

// B: pure editorial typography. Asymmetric, generous negative space.
const B = (c, w, h) => doc(w, h, `body{background:#0c0c0c;color:#F3EEE3}.wrap{position:absolute;inset:0;padding:96px 96px 90px;display:flex;flex-direction:column}.lab{font-size:21px;letter-spacing:.34em;color:#C9AE78}.ar{font-size:${c.arabic ? (c.arabic.length > 60 ? 74 : 112) : 0}px;line-height:1.55;text-align:right;color:#EFE6D2;margin-top:${c.arabic ? 120 : 0}px}
.h{font-size:${hl(c.headline, c.arabic ? 52 : 92)}px;line-height:1.06;letter-spacing:-.04em;font-weight:500;max-width:${c.arabic ? 760 : 860}px;margin-top:${c.arabic ? 56 : 'auto'}px}.rule{width:72px;height:2px;background:#C9AE78;margin-top:44px}.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end}.s{font-size:23px;color:#8a867d;letter-spacing:.06em}.mk{height:70px}`,
  `<div class=wrap><div class=lab>${esc(c.label)}</div>${c.arabic ? `<div class=ar>${esc(c.arabic)}</div>` : ""}<div class=h>${esc(c.headline)}</div>${c.sub ? `<div style="font-size:30px;color:#9c9890;margin-top:30px;max-width:700px;line-height:1.4">${esc(c.sub)}</div>` : ""}<div class=rule></div><div class=foot><div class=s>${esc(c.source || c.cta || "")}</div><img class=mk src="${mark}"></div></div>`);

// C: cinematic atmosphere. Warm stone wall, defocused, a slow beam of light.
const C = (c, w, h) => doc(w, h, `body{background:#0a0806}.bg{position:absolute;inset:-40px;background:url(${img("stone-wall.jpg")}) center/cover;filter:blur(4px) brightness(.8) saturate(.95)}.v{position:absolute;inset:0;background:radial-gradient(130% 90% at 25% 0%,rgba(255,222,170,.28),transparent 55%),linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.7) 80%)}
.wrap{position:absolute;inset:0;padding:92px 96px 88px;display:flex;flex-direction:column;color:#F3EEE3}.mk{height:74px;width:auto;align-self:flex-start}.b{margin-top:auto}.lab{font-size:21px;letter-spacing:.34em;color:#d8bd86}.ar{font-size:${c.arabic && c.arabic.length > 60 ? 54 : 68}px;line-height:1.75;text-align:right;color:#F3EEE3;margin-top:36px}.h{font-size:${hl(c.headline, c.headline.length > 40 ? 60 : 76)}px;line-height:1.08;letter-spacing:-.035em;font-weight:500;margin-top:26px;max-width:880px}.s{font-size:24px;color:#cbbfa6;margin-top:36px;letter-spacing:.06em}`,
  `<div class=bg></div><div class=v></div><div class=wrap><img class=mk src="${mark}"><div class=b><div class=lab>${esc(c.label)}</div>${c.arabic ? `<div class=ar>${esc(c.arabic)}</div>` : ""}<div class=h>${esc(c.headline)}</div>${c.source ? `<div class=s>${esc(c.source)}</div>` : ""}</div></div>`);

// D: contemporary monochrome. Bold, high-contrast, almost poster-like.
const D = (c, w, h) => doc(w, h, `body{background:#efede8;color:#0a0a0a}.wrap{position:absolute;inset:0;padding:92px 90px 90px;display:flex;flex-direction:column}.lab{font-size:21px;letter-spacing:.34em;font-weight:600}.ar{font-size:${c.arabic ? 88 : 0}px;line-height:1.5;text-align:right;margin-top:${c.arabic ? 70 : 0}px}.h{font-size:${hl(c.headline, c.headline.length > 40 ? 84 : 118)}px;line-height:.98;letter-spacing:-.055em;font-weight:600;margin-top:${c.arabic ? 46 : 'auto'}px}.s{font-size:24px;margin-top:40px;letter-spacing:.06em;color:#555}.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end}.badge{width:112px;height:112px;border-radius:50%;background:#000;display:grid;place-items:center}.badge img{height:66px}`,
  `<div class=wrap><div class=lab>${esc(c.label)}</div>${c.arabic ? `<div class="ar">${esc(c.arabic)}</div>` : ""}<div class=h>${esc(c.headline)}</div>${c.sub ? `<div class=s>${esc(c.sub)}</div>` : ""}<div class=foot><div class=s style="margin:0">${esc(c.source || c.cta || "")}</div><div class=badge><img src="${mark}"></div></div></div>`);

// E: luxury heritage. A band of real embroidery above ivory-on-black typography.
const E = (c, w, h) => doc(w, h, `body{background:#0b0b0b;color:#F3EEE3}.band{position:absolute;left:0;top:0;width:100%;height:${Math.round(h * 0.3)}px;background:url(${img("placket-band.jpg")}) center 40%/cover;filter:saturate(.75) brightness(.85)}.fade{position:absolute;left:0;top:${Math.round(h * 0.3) - 220}px;width:100%;height:220px;background:linear-gradient(transparent,#0b0b0b)}
.wrap{position:absolute;left:0;right:0;top:${Math.round(h * 0.3) + 20}px;bottom:0;padding:30px 96px 84px;display:flex;flex-direction:column;align-items:center;text-align:center}.lab{font-size:21px;letter-spacing:.34em;color:#C9AE78}.ar{font-size:${c.arabic && c.arabic.length > 60 ? 50 : 64}px;line-height:1.8;color:#EFE6D2;margin-top:34px;max-width:820px}.h{font-size:${hl(c.headline, c.headline.length > 40 ? 62 : 82)}px;line-height:1.06;letter-spacing:-.04em;font-weight:500;margin-top:30px;max-width:860px}.s{font-size:24px;color:#9a9588;margin-top:32px;letter-spacing:.06em}.mk{height:72px;margin-top:auto}`,
  `<div class=band></div><div class=fade></div><div class=wrap><div class=lab>${esc(c.label)}</div>${c.arabic ? `<div class=ar>${esc(c.arabic)}</div>` : ""}<div class=h>${esc(c.headline)}</div>${c.source ? `<div class=s>${esc(c.source)}</div>` : ""}<img class=mk src="${mark}"></div>`);

// P / G: product-led. The product in an arched window on warm ivory, never a baked-in logo or caption.
const P = (c, w, h, photo, light = true) => doc(w, h, `body{background:${light ? "linear-gradient(160deg,#efe8d9,#dccfb4)" : "#0d0d0d"};color:${light ? "#16130e" : "#F3EEE3"}}.win{position:absolute;right:${w > 1100 ? 70 : 80}px;top:${h > 1500 ? 230 : 120}px;width:${h > 1500 ? 560 : 460}px;height:${h > 1500 ? 800 : 600}px;border-radius:300px 300px 22px 22px;overflow:hidden;box-shadow:0 50px 90px -30px rgba(60,40,10,.55)}.win img{width:100%;height:100%;object-fit:cover;transform:scale(1.4);transform-origin:78% 22%}
.wrap{position:absolute;left:84px;bottom:${h > 1500 ? 170 : 96}px;width:${h > 1500 ? 880 : 640}px}.lab{font-size:21px;letter-spacing:.34em;color:#8a6d33;font-weight:600}.h{font-size:${hl(c.headline, c.headline.length > 30 ? 80 : 96)}px;line-height:1;letter-spacing:-.05em;font-weight:600;margin-top:24px}.sub{font-size:30px;line-height:1.4;color:${light ? "#4b4437" : "#a7a296"};margin-top:28px;max-width:560px}.badge{position:absolute;left:84px;top:84px;width:104px;height:104px;border-radius:50%;background:#000;display:grid;place-items:center}.badge img{height:62px}.url{margin-top:34px;font-size:24px;letter-spacing:.05em}`,
  `<div class=badge><img src="${mark}"></div><div class=win><img src="${img(photo)}"></div><div class=wrap><div class=lab>${esc(c.label)}</div><div class=h>${esc(c.headline)}</div>${c.sub ? `<div class=sub>${esc(c.sub)}</div>` : ""}${c.cta ? `<div class=url>${esc(c.cta)}</div>` : ""}</div>`);

// Full-bleed product detail with caption.
const F = (c, w, h, photo) => doc(w, h, `body{background:#000}.p{position:absolute;inset:0;background:url(${img(photo)}) center/cover}.v{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.72) 82%)}.wrap{position:absolute;left:84px;right:84px;bottom:92px;color:#F3EEE3}.lab{font-size:21px;letter-spacing:.34em;color:#d8bd86}.h{font-size:${hl(c.headline, 88)}px;line-height:1.02;letter-spacing:-.045em;font-weight:500;margin-top:22px;max-width:820px}.sub{font-size:28px;color:#cfc8b8;margin-top:24px}.mk{position:absolute;right:84px;top:84px;height:74px}`,
  `<div class=p></div><div class=v></div><img class=mk src="${mark}"><div class=wrap><div class=lab>${esc(c.label)}</div><div class=h>${esc(c.headline)}</div>${c.sub ? `<div class=sub>${esc(c.sub)}</div>` : ""}</div>`);

const renderCard = (c, w, h) => { switch (c.dir) { case "A": return A(c, w, h, false); case "Adusk": return A(c, w, h, true); case "B": return B(c, w, h); case "C": return C(c, w, h); case "D": return D(c, w, h); case "E": return E(c, w, h); case "P": return P(c, w, h, c.photo, true); case "G": return P(c, w, h, "shemagh-sayyani.jpg", true); default: return B(c, w, h); } };

const campaigns = {
  giveaway: { photo: "shemagh-sayyani.jpg", photo2: "shemagh-qafsah.jpg", noun: "shemagh", prize: "premium Yaqeen shemagh", worth: "Worth £24.99. You choose the colour. Free UK delivery.", label: "RAMADAN COMMUNITY GIVEAWAY", dates: ["Opens Friday 29 January", "Closes Friday 5 February", "Winner announced Saturday 6 February"], url: "yaqeencollective.com/giveaway/ramadan-shemagh-giveaway" },
  "thobe-giveaway": { photo: "thobe-white.jpg", photo2: "thobe-white.jpg", noun: "thobe", prize: "Yaqeen thobe", worth: "You choose the size and colour. Free UK delivery.", label: "RAMADAN THOBE GIVEAWAY", dates: ["Opens Friday 12 February", "Closes Friday 19 February", "Winner announced Saturday 20 February"], url: "yaqeencollective.com/giveaway/ramadan-thobe-giveaway" },
};
function giveawayJobs() {
  const jobs = [];
  for (const [k, g] of Object.entries(campaigns)) {
    const pre = k === "giveaway" ? "giveaway" : k;
    jobs.push([`${pre}-1`, 1080, 1350, P({ label: g.label, headline: `Win a ${g.prize}.`, sub: g.worth }, 1080, 1350, g.photo)]);
    jobs.push([`${pre}-2`, 1080, 1350, B({ label: "HOW TO ENTER", headline: "Free to enter. No purchase needed.", sub: "Enter on our website, or send the DM JOINED YAQEEN COMMUNITY on Instagram.", source: "Terms apply" }, 1080, 1350)]);
    jobs.push([`${pre}-3`, 1080, 1350, F({ label: "THE PRIZE", headline: g.noun === "shemagh" ? "Real craft, in the colour you choose." : "Tailored for the season.", sub: g.worth }, 1080, 1350, g.photo2)]);
    jobs.push([`${pre}-4`, 1080, 1350, D({ label: "KEY DATES", headline: g.dates.join(". ") + ".", sub: "UK residents aged 18 or over. Marketing consent is never needed to enter." }, 1080, 1350)]);
    jobs.push([`${pre}-5`, 1080, 1350, B({ label: "ENTER NOW", headline: g.url, sub: "Joining our email community and WhatsApp Channel is welcome, never required.", source: "Terms apply" }, 1080, 1350)]);
    jobs.push([`story-${pre}`, 1080, 1920, P({ label: g.label, headline: `Win a ${g.prize}.`, sub: "Free to enter. Link in story.", cta: "" }, 1080, 1920, g.photo)]);
    jobs.push([`${pre}-email-banner`, 1200, 600, doc(1200, 600, `body{background:linear-gradient(160deg,#efe8d9,#dccfb4);color:#16130e}.win{position:absolute;right:70px;top:46px;width:360px;height:508px;border-radius:200px 200px 16px 16px;overflow:hidden;box-shadow:0 40px 70px -30px rgba(60,40,10,.55)}.win img{width:100%;height:100%;object-fit:cover;transform:scale(1.4);transform-origin:78% 22%}.t{position:absolute;left:70px;top:70px;bottom:70px;width:640px;display:flex;flex-direction:column}.lab{font-size:17px;letter-spacing:.32em;color:#8a6d33;font-weight:600}.h{font-size:66px;line-height:1;letter-spacing:-.05em;font-weight:600;margin-top:22px}.s{font-size:24px;color:#4b4437;margin-top:22px}.mk{height:62px;margin-top:auto;align-self:flex-start;background:#000;border-radius:50%;padding:14px}`, `<div class=win><img src="${img(g.photo)}"></div><div class=t><div class=lab>${g.label}</div><div class=h>Win a ${g.prize}.</div><div class=s>Free to enter. ${g.dates[1]}.</div><img class=mk src="${mark}"></div>`)]);
    jobs.push([`${pre}-countdown`, 1080, 1350, P({ label: g.label, headline: "Opens tomorrow.", sub: g.dates[0] + " at 18:00. Free to enter.", cta: g.url }, 1080, 1350, g.photo)]);
    jobs.push([`${pre}-winner`, 1080, 1350, B({ label: "THE WINNER", headline: "Our winner has been chosen.", sub: "Thank you to everyone who entered. We have contacted the winner directly.", source: "yaqeencollective.com" }, 1080, 1350)]);
  }
  return jobs;
}
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 1 }); const out = "public/media/community"; fs.mkdirSync(out, { recursive: true });
  const risky = /[\u06D6-\u06ED\u08D3-\u08FF\u06DD]/; const noMarks = (c) => (c.arabic && risky.test(c.arabic) ? { ...c, arabic: undefined } : c); // Quranic annotation marks are missing from the system font: those cards carry English only
  const jobs = [...Object.entries(plan.cards).filter(([, c]) => c.dir === "E").map(([k, c]) => [k, 1080, 1350, renderCard(noMarks(c), 1080, 1350)]),
    ["story-community", 1080, 1920, B({ label: "YOU'RE INVITED", headline: "Closer to what matters.", sub: "Join the Yaqeen community. Early access, member offers and giveaways. Free.", source: "yaqeencollective.com/community" }, 1080, 1920)],
    ["story-whatsapp", 1080, 1920, E({ label: "THE OFFICIAL CHANNEL", headline: "Yaqeen, in your pocket.", source: "Link in bio" }, 1080, 1920)],
    ["post-community", 1080, 1350, E({ label: "THE YAQEEN COMMUNITY", headline: "Closer to what matters.", source: "yaqeencollective.com/community" }, 1080, 1350)],
    ...giveawayJobs()];
  for (const [k, w, h, html] of jobs) { await p.setViewportSize({ width: w, height: h }); await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(80); await p.screenshot({ path: path.join(out, k + ".png") }); }
  await b.close(); console.log("rendered", jobs.length);
})();
