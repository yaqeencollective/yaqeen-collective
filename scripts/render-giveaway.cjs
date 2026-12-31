/* First-giveaway poster set (founder, 30 Dec 2026): two winners, a Yaqeen shemagh and a Yaqeen kufi, entries close Sunday 17 January 21:00 UK.
   Three compositions in the three permitted colourways (black, ivory, charcoal), flat gold, Inter, no gradients. Feed 1080x1350 and Story 1080x1920.
   Run: node scripts/render-giveaway.cjs */
const { fs, chromium, top, foot, shot } = require("./lib/cream.cjs");
const out = "public/media/community/giveaway"; fs.mkdirSync(out, { recursive: true });
const CLOSE = "Entries close Sunday 17 January, 21:00 UK";
const W = (s) => `font-weight:700;letter-spacing:-.06em;${s}`;
const wrap = (story, y1, y2, inner) => `<div style="position:absolute;left:84px;right:84px;top:${story ? y2 : y1}px">${inner}</div>`;

const CLOSE_L = "Entries close 17 January · 24 January if we are under 100";

// 1. Black: a giant gold 2, the two prizes, the three steps. Type only.
const win = (h) => { const s = h > 1500;
  return `${top("The Yaqeen WhatsApp Channel")}<div style="position:absolute;left:84px;right:84px;top:${s ? 215 : 175}px"><div class=k style="font-size:34px">The first giveaway · Free to enter</div>
<div style="display:flex;align-items:flex-end;gap:${s ? 44 : 34}px;margin-top:${s ? 20 : 8}px"><div class=h style="font-weight:700;letter-spacing:-.07em;font-size:${s ? 640 : 560}px;line-height:.78;color:#C2A15B"><em>2</em></div><div class=h style="font-weight:700;letter-spacing:-.05em;font-size:${s ? 126 : 112}px;line-height:.92;padding-bottom:${s ? 40 : 26}px">winners.</div></div>
<div class=h style="font-weight:700;letter-spacing:-.055em;font-size:${s ? 176 : 132}px;line-height:.94;margin-top:${s ? 70 : 44}px">A shemagh.<br><em>A kufi.</em></div></div>
<div style="position:absolute;left:84px;right:84px;top:${s ? 1400 : 1040}px">${steps(s)}<div style="font-size:${s ? 30 : 25}px;color:#b3a88f;margin-top:${s ? 44 : 30}px;letter-spacing:-.01em">${CLOSE_L}. Link in bio.</div></div>`; };

// 2. The 100 poster set (founder favourite): black and gold above, ivory below. Slide 1 hook, slide 2 how to enter, slide 3 the rules.
const pill = (t, solid) => `<span style="display:inline-flex;align-items:center;height:${solid === "s" ? 84 : 72}px;padding:0 40px;border-radius:999px;${solid ? "background:#EFE6D2;color:#0B0A09" : "border:2px solid rgba(239,230,210,.4);color:#EFE6D2"};font-size:30px;font-weight:650;letter-spacing:-.015em">${t}</span>`;
// Slide 1, black: one colourway per poster.
const hook = (h) => { const s = h > 1500;
  return `${top("Yaqeen Collective")}<div style="position:absolute;left:84px;right:84px;top:${s ? 270 : 236}px"><div class=k style="font-size:${s ? 36 : 32}px">The Yaqeen WhatsApp Channel</div>
<div class=h style="font-weight:700;letter-spacing:-.075em;font-size:${s ? 560 : 520}px;line-height:.8;margin-top:${s ? 36 : 20}px;color:#C2A15B"><em>100</em></div>
<div class=h style="font-weight:700;letter-spacing:-.055em;font-size:${s ? 112 : 100}px;margin-top:${s ? 56 : 34}px;white-space:nowrap">Be one of the first.</div>
<div style="font-size:${s ? 56 : 50}px;font-weight:650;letter-spacing:-.04em;color:#EFE6D2;margin-top:${s ? 64 : 40}px;padding-top:${s ? 44 : 28}px;border-top:2px solid #C2A15B;width:${s ? 560 : 470}px;line-height:1.1">Two winners.<br>A shemagh and a kufi.</div>
<div style="display:flex;gap:16px;margin-top:${s ? 56 : 34}px">${pill("Free to enter", "s")}${pill("One entry each")}</div></div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 96 : 56}px;display:flex;justify-content:space-between;font-size:${s ? 28 : 24}px;color:#8f8468;letter-spacing:-.01em;border-top:1px solid rgba(239,230,210,.2);padding-top:24px"><span>Entries close 17 January · 24 January if under 100</span><span>Link in bio</span></div>`; };

// Slide 2, ivory.
const how = (h) => { const s = h > 1500; const r = (n, t, sub) => `<div style="border-top:2px solid #0B0A09;padding:${s ? 40 : 28}px 0;display:flex;gap:30px;align-items:baseline"><span style="font-size:${s ? 40 : 32}px;font-weight:700;color:#7a5c22;width:70px">${n}</span><div><div style="font-weight:700;letter-spacing:-.05em;font-size:${s ? 104 : 80}px;line-height:1">${t}</div><div style="font-size:${s ? 34 : 28}px;color:#5b5240;margin-top:10px;letter-spacing:-.01em">${sub}</div></div></div>`;
  return `<!--light-->${top("How to enter")}<div style="position:absolute;left:84px;right:84px;top:${s ? 270 : 232}px"><div style="font-weight:700;letter-spacing:-.06em;font-size:${s ? 190 : 134}px;line-height:.92">Two steps.<br>One minute.</div><div style="margin-top:${s ? 80 : 50}px">${r("01", "Follow the Channel", "The Yaqeen WhatsApp Channel. Link in bio.")}${r("02", "Send us a DM", "On Instagram: the word community and your email.")}${r("+", "Join the community", "Optional: early access and offers. Never needed to enter.")}<div style="border-top:2px solid #0B0A09"></div></div></div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 96 : 56}px;display:flex;justify-content:space-between;font-size:${s ? 28 : 24}px;color:#5b5240;letter-spacing:-.01em"><span>Free to enter · Two winners</span><span>Closes 17 Jan · 24 Jan if under 100</span></div>`; };

const rules = (h) => { const s = h > 1500; const L = ["Free to enter. No purchase necessary. One entry per person.", "To enter: follow the Channel, then message us your Instagram username and an email address.", "Joining the email community is optional. It is never needed to enter.", "Two winners, chosen at random: first prize a premium shemagh, second prize a kufi.", "Entries close Sunday 17 January at 21:00 UK if the Channel has reached 100 followers. If not, they stay open until Sunday 24 January at 21:00 and no longer.", "Winners are drawn the day after entries close, announced on the Channel and contacted on Instagram.", "UK entrants, 18 or over. No cash alternative. Not sponsored, endorsed or administered by Instagram, Meta or WhatsApp."];
  return `<!--stone-->${top("The giveaway rules")}<div style="position:absolute;left:84px;right:84px;top:${s ? 270 : 232}px"><div class=h style="font-weight:700;letter-spacing:-.06em;font-size:${s ? 170 : 116}px;line-height:.94">The rules,<br><em>in plain English.</em></div><div style="margin-top:${s ? 70 : 40}px">${L.map((t, i) => `<div style="border-top:2px solid rgba(239,230,210,.22);padding:${s ? 26 : 17}px 0;display:flex;gap:26px;font-size:${s ? 36 : 28}px;line-height:1.25;letter-spacing:-.02em"><span style="color:#C2A15B;font-weight:700;width:46px">${String(i + 1).padStart(2, "0")}</span><span>${t}</span></div>`).join("")}<div style="border-top:2px solid rgba(239,230,210,.22)"></div></div></div>${foot(s ? 96 : 50, "Yaqeen Collective", "Link in bio")}`; };

// 3. Charcoal: the prizes as a bold numbered list. Type only.
const two = (h) => { const s = h > 1500; const row = (n, t, sub) => `<div style="border-top:2px solid rgba(239,230,210,.24);padding:${s ? 44 : 30}px 0;display:flex;align-items:baseline;gap:34px"><span style="font-size:34px;color:#C2A15B;font-weight:700;width:60px">${n}</span><div><div class=h style="font-weight:700;letter-spacing:-.06em;font-size:${s ? 196 : 170}px;line-height:.9">${t}</div><div style="font-size:${s ? 34 : 29}px;color:#b3a88f;margin-top:10px;letter-spacing:-.01em">${sub}</div></div></div>`;
  return `<!--stone-->${top("The first giveaway")}<div style="position:absolute;left:84px;right:84px;top:${s ? 235 : 190}px"><div class=h style="font-weight:700;letter-spacing:-.055em;font-size:${s ? 150 : 124}px;line-height:.94;margin-bottom:${s ? 70 : 44}px">Two winners.<br><em>Two gifts.</em></div>${row("01", "Shemagh", "A Yaqeen shemagh")}${row("02", "Kufi", "A Yaqeen kufi")}<div style="border-top:2px solid rgba(239,230,210,.24);padding-top:30px;font-size:${s ? 32 : 27}px;color:#b3a88f;letter-spacing:-.01em">Free to enter. ${CLOSE}. Link in bio.</div></div>`; };

// 4. Countdown and notice posters: one idea each, one colourway each. Winners graphics are made after the real draw: node scripts/render-giveaway.cjs --winners "First winner|Second winner".
const countdown = ({ theme = "", big, line, close, dark = true, size = 1 }) => (h) => { const s = h > 1500; const ink = dark ? "#F1E8D3" : "#0B0A09", gold = dark ? "#C2A15B" : "#0B0A09", mute = dark ? "#b3a88f" : "#5b5240";
  return `${theme}${top("The first giveaway")}<div style="position:absolute;left:84px;right:84px;top:${s ? 560 : 330}px"><div class=h style="font-weight:700;letter-spacing:-.075em;font-size:${Math.round((s ? 400 : 330) * size)}px;line-height:.82;color:${gold}">${big}</div>
<div class=h style="font-weight:700;letter-spacing:-.055em;font-size:${s ? 128 : 104}px;line-height:.95;margin-top:${s ? 40 : 28}px;color:${ink}">${line}</div>
<div style="font-size:${s ? 40 : 34}px;font-weight:600;letter-spacing:-.035em;color:${mute};margin-top:${s ? 56 : 36}px;line-height:1.15">A premium shemagh. A kufi.</div></div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 96 : 56}px;display:flex;justify-content:space-between;font-size:${s ? 28 : 24}px;color:${mute};letter-spacing:-.01em;border-top:1px solid ${dark ? "rgba(239,230,210,.2)" : "rgba(11,10,9,.25)"};padding-top:24px"><span>${close}</span><span>Link in bio</span></div>`; };
const NOTICES = {
  "count-3": countdown({ big: "3", line: "days left to enter.", close: "Free to enter · Closes 17 Jan · 21:00 UK" }),
  "count-last": countdown({ theme: "<!--light-->", dark: false, big: "Last", size: 1, line: "day to enter.", close: "Free to enter · Closes tomorrow, 21:00 UK" }),
  "count-tonight": countdown({ theme: "<!--stone-->", big: "Tonight", size: .74, line: "at 21:00 UK.", close: "Free to enter · Last chance" }),
  "extended": countdown({ big: "24 Jan", size: .86, line: "is the new date.", close: "Final date · Closes 21:00 UK" }),
};
const winnersPoster = (names) => (h) => { const s = h > 1500; const [a, b] = names; const row = (n, prize, who) => `<div style="border-top:2px solid rgba(239,230,210,.24);padding:${s ? 44 : 30}px 0"><div style="font-size:${s ? 34 : 28}px;color:#C2A15B;font-weight:650">${n}</div><div class=h style="font-weight:700;letter-spacing:-.05em;font-size:${s ? 120 : 92}px;line-height:1;margin-top:10px">${who}</div><div style="font-size:${s ? 36 : 30}px;color:#b3a88f;margin-top:8px;letter-spacing:-.01em">${prize}</div></div>`;
  return `<!--stone-->${top("The first giveaway")}<div style="position:absolute;left:84px;right:84px;top:${s ? 300 : 215}px"><div class=h style="font-weight:700;letter-spacing:-.06em;font-size:${s ? 170 : 126}px;line-height:.94;margin-bottom:${s ? 70 : 44}px">Our two<br><em>winners.</em></div>${row("First prize", "A premium Yaqeen shemagh", a)}${row("Second prize", "A Yaqeen kufi", b)}<div style="border-top:2px solid rgba(239,230,210,.24)"></div></div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 96 : 56}px;font-size:${s ? 30 : 25}px;color:#b3a88f;letter-spacing:-.01em">Chosen at random. Thank you to everyone who entered.</div>`; };
// 5. Social-proof set (three versions). Uses the genuine, anonymised DM crop (public/media/community/giveaway/proof-dm.png: the entry word only, email hidden, no name, photo or reply)
//    and an editable entry count (data/giveaway-proof.json). Never invent entries: change the number only when it is true. Run: node scripts/render-giveaway.cjs --proof
const NUM = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const entries = JSON.parse(fs.readFileSync("data/giveaway-proof.json", "utf8")).entries;

const sofar = entries === 0 ? "Be the first to enter" : entries === 1 ? "One entry so far" : `${entries < 10 ? NUM[entries] : entries} entries so far`;
const noun = entries === 1 ? "entry" : "entries";
const URLTXT = "yaqeencollective.com/links";
const dm = (w, label, dark = true) => `<div style="width:${w}px"><div style="font-size:26px;letter-spacing:-.005em;color:${dark ? "#8f8468" : "#5b5240"};margin-bottom:14px">${label}</div><img src="${proofImg}" style="width:${w}px;display:block;border-radius:0"></div>`;
const cta = (dark, h) => `<div style="display:flex;align-items:center;gap:22px;flex-wrap:wrap"><span style="display:inline-flex;align-items:center;height:${h}px;padding:0 44px;border-radius:999px;background:${dark ? "#EFE6D2" : "#0B0A09"};color:${dark ? "#0B0A09" : "#EFE6D2"};font-size:32px;font-weight:650;letter-spacing:-.02em">Fancy your chances? Enter for free.</span></div>`;
// Type-only poster in three colourways (ivory, black, charcoal). The founder posts a real entry screenshot as the next slide, so no DM image is shown.
const THEMES = {
  light: { tag: "<!--light-->", bg: "#F0E3B8", ink: "#0B0A09", num: "#0B0A09", sub: "#5b5240", rule: "#7a5c22", pill: "#0B0A09", pillInk: "#F0E3B8" },
  dark: { tag: "", bg: "#0B0A09", ink: "#F1E8D3", num: "#C2A15B", sub: "#b3a88f", rule: "#C2A15B", pill: "#EFE6D2", pillInk: "#0B0A09" },
  white: { tag: "<!--light-->", bg: "#F7F4EC", ink: "#0B0A09", num: "#9C7A2E", sub: "#5b5240", rule: "#9C7A2E", pill: "#0B0A09", pillInk: "#F7F4EC" },
  gold: { tag: "<!--light-->", bg: "#C9A85F", ink: "#0B0A09", num: "#0B0A09", sub: "#2e2610", rule: "#0B0A09", pill: "#0B0A09", pillInk: "#F0E3B8" },
  umber: { tag: "", bg: "#33291C", ink: "#F1E8D3", num: "#E2C27A", sub: "#c4b690", rule: "#E2C27A", pill: "#F0E3B8", pillInk: "#0B0A09" },
  crimson: { tag: "", bg: "#5A1420", ink: "#F6ECD8", num: "#E8C77E", sub: "#dcc3b0", rule: "#E8C77E", pill: "#F6ECD8", pillInk: "#3a0b14" },
  forest: { tag: "", bg: "#0F3023", ink: "#F3EBD6", num: "#E2C27A", sub: "#b9c7b5", rule: "#E2C27A", pill: "#F3EBD6", pillInk: "#0a2118" },
  navy: { tag: "", bg: "#12203A", ink: "#F3EBD6", num: "#E2C27A", sub: "#b4bdd0", rule: "#E2C27A", pill: "#F3EBD6", pillInk: "#0b1527" },
  plum: { tag: "", bg: "#3A1B3F", ink: "#F6ECD8", num: "#E8C77E", sub: "#cbb6cf", rule: "#E8C77E", pill: "#F6ECD8", pillInk: "#24102a" },
  stone: { tag: "<!--stone-->", bg: "#242320", ink: "#F1E8D3", num: "#D3B56D", sub: "#b3a88f", rule: "#D3B56D", pill: "#EFE6D2", pillInk: "#0B0A09" },
};
const proofOf = (t) => (h) => { const s = h > 1500; const c = THEMES[t]; return `${c.tag}<style>body{background:${c.bg}!important}</style>${top("The Yaqeen community giveaway")}<div style="position:absolute;left:84px;right:84px;top:${s ? 330 : 250}px"><div class=h style="font-weight:700;letter-spacing:-.06em;font-size:${s ? 150 : 112}px;line-height:.95;color:${c.ink}">Two prizes.</div>
<div class=h style="font-weight:700;letter-spacing:-.08em;font-size:${s ? 680 : 430}px;line-height:.82;color:${c.num};margin-top:${s ? 50 : 20}px">${entries}</div>
<div class=h style="font-weight:700;letter-spacing:-.05em;font-size:${s ? 120 : 92}px;line-height:1;color:${c.ink};margin-top:${s ? 40 : 16}px">${noun} so far.</div>
<div style="width:72px;height:2px;background:${c.rule};margin:${s ? 64 : 34}px 0"></div>
<div style="font-size:${s ? 46 : 34}px;font-weight:600;letter-spacing:-.03em;color:${c.sub};line-height:1.2">A premium shemagh. A Masri kufi.<br>Two winners. Free to enter.</div></div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 120 : 52}px"><span style="display:inline-flex;align-items:center;height:${s ? 100 : 88}px;padding:0 44px;border-radius:999px;background:${c.pill};color:${c.pillInk};font-size:32px;font-weight:650;letter-spacing:-.02em">Fancy your chances? Enter for free.</span><div style="font-size:${s ? 30 : 25}px;color:${c.sub};margin-top:26px">${URLTXT}</div></div>`; };
const entryImg = "data:image/png;base64," + fs.readFileSync("public/media/community/giveaway/proof-entry-full.png").toString("base64");
// Slide 2: the genuine first entry as a full Instagram DM screenshot (entrant name and photo blurred, email blurred, old rules text blurred), on the same colourway.
const entryOf = (t) => (h) => { const s = h > 1500; const c = THEMES[t]; const w = s ? 620 : 560;
  return `${c.tag}<style>body{background:${c.bg}!important}</style>${top("The Yaqeen community giveaway")}` + (s
  ? `<div style="position:absolute;left:84px;right:84px;top:250px"><div class=h style="font-weight:700;letter-spacing:-.06em;font-size:120px;line-height:.95;color:${c.ink}">The first entry.</div><div style="font-size:44px;font-weight:600;letter-spacing:-.03em;color:${c.num};margin-top:28px">Yours could be next.</div></div><img src="${entryImg}" style="position:absolute;left:230px;top:470px;width:${w}px;border-radius:56px"><div style="position:absolute;left:84px;right:84px;bottom:110px"><span style="display:inline-flex;align-items:center;height:96px;padding:0 40px;border-radius:999px;background:${c.pill};color:${c.pillInk};font-size:30px;font-weight:650">Enter for free</span><span style="font-size:28px;color:${c.sub};margin-left:28px">${URLTXT}</span></div>`
  : `<div style="position:absolute;left:84px;top:260px;width:380px"><div class=h style="font-weight:700;letter-spacing:-.06em;font-size:104px;line-height:.95;color:${c.ink}">The first<br>entry.</div><div style="font-size:42px;font-weight:600;letter-spacing:-.03em;color:${c.num};margin-top:30px;line-height:1.1">Yours<br>could be<br>next.</div></div><img src="${entryImg}" style="position:absolute;right:84px;top:236px;width:${w * 0.93}px;border-radius:48px"><div style="position:absolute;left:84px;bottom:52px"><span style="display:inline-flex;align-items:center;height:80px;padding:0 36px;border-radius:999px;background:${c.pill};color:${c.pillInk};font-size:28px;font-weight:650">Enter for free</span><div style="font-size:24px;color:${c.sub};margin-top:16px">${URLTXT}</div></div>`); };
const proofSet = { "proof-1": proofOf("light"), "proof-2": proofOf("dark"), "proof-3": proofOf("stone"), "proof-4": proofOf("white"), "proof-5": proofOf("gold"), "proof-6": proofOf("umber"), "proof-7": proofOf("crimson"), "proof-8": proofOf("forest"), "proof-9": proofOf("navy"), "proof-10": proofOf("plum") };
const ORDER = ["light","dark","stone","white","gold","umber","crimson","forest","navy","plum"];
ORDER.forEach((t, k) => { proofSet[`entry-${k + 1}`] = entryOf(t); });
// "Comments do not count" reminder (two real steps, optional email community) in several colourways. Run: node scripts/render-giveaway.cjs --steps
const stepsOf = (t) => (h) => { const s = h > 1500; const c = THEMES[t];
  const step = (n, a, b) => `<div style="display:flex;gap:${s ? 36 : 28}px;align-items:flex-start;margin-top:${s ? 44 : 26}px"><div class=h style="font-weight:700;font-size:${s ? 110 : 84}px;line-height:.9;color:${c.num};letter-spacing:-.05em;min-width:${s ? 70 : 54}px">${n}</div><div><div style="font-size:${s ? 52 : 40}px;font-weight:650;letter-spacing:-.035em;color:${c.ink};line-height:1.08">${a}</div><div style="font-size:${s ? 34 : 27}px;color:${c.sub};letter-spacing:-.02em;margin-top:10px;line-height:1.25">${b}</div></div></div>`;
  return `${c.tag}<style>body{background:${c.bg}!important}</style>${top("The Yaqeen community giveaway")}<div style="position:absolute;left:84px;right:84px;top:${s ? 290 : 235}px"><div class=h style="font-weight:700;letter-spacing:-.06em;font-size:${s ? 128 : 100}px;line-height:.95;color:${c.ink}">A comment<br>is not an entry.</div><div style="font-size:${s ? 44 : 34}px;font-weight:600;letter-spacing:-.03em;color:${c.num};margin-top:${s ? 36 : 22}px">Three steps are.</div>
${step(1, "Follow the Channel", "WhatsApp. Link in bio.")}${step(2, "Join the email community", "Early access and offers. Optional, and never needed to enter.")}${step(3, "DM us the word community", "On Instagram, with your email and a screenshot showing you follow the Channel.")}</div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 110 : 52}px"><div style="font-size:${s ? 30 : 24}px;color:${c.ink};font-weight:600;letter-spacing:-.02em">Two winners. A shemagh and a kufi. Closes Sunday 17 January, 9pm UK (24 January if under 100 followers).</div><div style="font-size:${s ? 28 : 23}px;color:${c.sub};margin-top:14px">${URLTXT}</div></div>`; };
const commentImg = "data:image/png;base64," + fs.readFileSync("public/media/community/giveaway/proof-comment.png").toString("base64");
// Slide 1 of the "a comment is not an entry" set: a genuine comment (name and photo blurred) as the example.
const commentOf = (t) => (h) => { const s = h > 1500; const c = THEMES[t];
  return `${c.tag}<style>body{background:${c.bg}!important}</style>${top("The Yaqeen community giveaway")}<div style="position:absolute;left:84px;right:84px;top:${s ? 330 : 290}px"><div class=h style="font-weight:700;letter-spacing:-.06em;font-size:${s ? 140 : 112}px;line-height:.95;color:${c.ink}">A comment<br><span style="color:${c.num}">is not an entry.</span></div>
<img src="${commentImg}" style="width:${s ? 912 : 912}px;display:block;margin-top:${s ? 100 : 70}px;border-radius:26px"><div style="font-size:${s ? 50 : 40}px;font-weight:600;letter-spacing:-.03em;color:${c.ink};margin-top:${s ? 64 : 48}px;line-height:1.15">Lovely to see the support. To be in the draw, there are three steps.</div></div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 110 : 52}px;font-size:${s ? 34 : 28}px;font-weight:650;color:${c.num};letter-spacing:-.02em">Swipe for the steps &rarr;</div>`; };
const eImg = (n) => "data:image/png;base64," + fs.readFileSync(`public/media/community/giveaway/entry-${n}.png`).toString("base64");
// Slide 3: how many people have entered (real DMs, names, photos and emails blurred or cropped out). Count comes from data/giveaway-proof.json.
const tallyOf = (t) => (h) => { const s = h > 1500; const c = THEMES[t]; const k = s ? 1.45 : 1.3; const dims = { a: 457, b: 594, c: 605 };
  const bub = (n, lab) => `<div style="margin-top:${s ? 34 : 22}px"><div style="font-size:${s ? 28 : 23}px;color:${c.sub};margin:0 0 8px 8px;letter-spacing:-.01em">${lab}</div><img src="${eImg(n)}" style="width:${dims[n] * k}px;display:block;border-radius:${s ? 40 : 34}px"></div>`;
  const word = entries < 10 ? NUM[entries] : String(entries);
  return `${c.tag}<style>body{background:${c.bg}!important}</style>${top("The Yaqeen community giveaway")}<div style="position:absolute;left:84px;right:84px;top:${s ? 280 : 232}px"><div class=h style="font-weight:700;letter-spacing:-.06em;font-size:${s ? 130 : 100}px;line-height:.95;color:${c.ink}">${word} people<br><span style="color:${c.num}">have entered.</span></div>
${bub("a", "Entry 1")}${bub("b", "Entry 2")}${bub("c", "Entry 3")}</div>
<div style="position:absolute;left:84px;right:84px;bottom:${s ? 110 : 48}px"><div class=h style="font-weight:700;letter-spacing:-.05em;font-size:${s ? 70 : 52}px;line-height:1;color:${c.num};margin-bottom:${s ? 30 : 18}px">Yours could be next.</div><div style="font-size:${s ? 28 : 23}px;color:${c.sub}">DM us the word community. Steps on the next slide. ${URLTXT}</div></div>`; };
const stepsSet = { "tally-1": tallyOf("crimson"), "comment-1": commentOf("crimson"), "comment-2": commentOf("light"), "steps-1": stepsOf("light"), "steps-2": stepsOf("crimson"), "steps-3": stepsOf("forest"), "steps-4": stepsOf("plum"), "steps-5": stepsOf("dark") };
const winArg = process.argv.indexOf("--winners") > -1 ? String(process.argv[process.argv.indexOf("--winners") + 1] || "").split("|").map((x) => x.trim()).filter(Boolean) : null;

(async () => { const b = await chromium.launch();
  for (const [tag, h] of [["feed", 1350], ["story", 1920]]) {
    if (process.argv.includes("--proof")) { for (const [k, f] of Object.entries(proofSet)) await shot(b, out, `${tag}-${k}`, h, f(h)); continue; }
    if (process.argv.includes("--steps")) { for (const [k, f] of Object.entries(stepsSet)) await shot(b, out, `${tag}-${k}`, h, f(h)); continue; }
    if (winArg) { if (winArg.length !== 2) throw new Error('Give exactly two names: --winners "First winner|Second winner"'); await shot(b, out, `${tag}-winners`, h, winnersPoster(winArg)(h)); continue; }
    await shot(b, out, `${tag}-100`, h, hook(h)); await shot(b, out, `${tag}-100-how`, h, how(h)); await shot(b, out, `${tag}-100-rules`, h, rules(h));
    for (const [k, f] of Object.entries(NOTICES)) await shot(b, out, `${tag}-${k}`, h, f(h));
  } await b.close(); console.log("done"); })();
