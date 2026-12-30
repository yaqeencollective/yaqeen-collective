/* The Community Draw artwork: join the WhatsApp Channel and the email community, DM "community" to enter. Shared style: scripts/lib/cream.cjs. Run: node scripts/render-draw.cjs */
const { fs, chromium, BASE, top, foot, row, foil } = require("./lib/cream.cjs");
const tick = `<svg viewBox="0 0 24 24" style="width:.7em;height:.7em;vertical-align:-.04em;margin-left:.12em"><rect width="24" height="24" rx="6" fill="#D3B56D"/><path d="M6 12.6l4 4 8-9.2" stroke="#14110c" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const NOTE = "Not sponsored, endorsed or administered by Instagram.";
const slides = [
  { kick: "The Community Draw", head: "Win a<br>Yaqeen piece.", sub: "Join the community, send one message, and you are in. Free to enter." },
  { kick: "Step 01", head: "Follow the<br>WhatsApp Channel.", sub: "Link in bio. Ten seconds, and you can leave any time." },
  { kick: "Step 02", head: "Join the<br>email community.", sub: "Same link. Your email, and you choose what you hear." },
  { kick: "Step 03", head: `DM us<br><em>community</em>${tick}`, sub: "Send it to our DMs with the email you used and a screenshot showing you follow the Channel." },
  { kick: "The draw", head: "One winner.<br>Chosen at 100.", sub: "The draw takes place when the Channel reaches 100 followers. The winner is announced here." },
  { kick: "Good to know", head: "Simple and<br>fair.", rows: [["Free to enter", "No purchase necessary"], ["One entry each", "The winner is chosen at random"], ["Your choice", "Leave either list at any time"]] },
];
const N = slides.length;
const dots = (n) => `<div class=dots style="bottom:128px">${slides.map((_, i) => `<i class="${i + 1 === n ? "on" : ""}"></i>`).join("")}</div>`;
const feed = (s, n) => `${top(`<span class=no>0${n} / 0${N}</span>`)}<div style="position:absolute;left:96px;right:96px;top:${s.rows ? 300 : 340}px"><div class=k>${s.kick}</div><div class=h style="font-size:${n === 1 ? 168 : n === 4 ? 146 : 140}px;margin-top:40px">${s.head}</div>${s.sub ? `<div class=s>${s.sub}</div>` : `<div style="margin-top:50px" class="rc plate">${s.rows.map(([a, b]) => row(a, b)).join("")}<div class=rule></div></div>`}</div>${dots(n)}${foot(70, "", n === N ? NOTE.replace("Not sponsored, endorsed or administered by Instagram.", "Not sponsored by Instagram") : "Link in bio")}`;
const story = (kick, head, sub, extra, size) => `${top()}<div style="position:absolute;left:96px;right:96px;top:470px"><div class=k>${kick}</div><div class=h style="font-size:${size || 150}px;margin-top:40px">${head}</div>${sub ? `<div class=s>${sub}</div>` : ""}${extra || ""}</div>${foot(96, "Yaqeen Collective", "Link in bio")}`;
const steps = `<div class="rc plate" style="margin-top:52px">${row("01  Follow the Channel", "Link in bio")}${row("02  Join the email community", "Same link")}${row(`03  DM us community${tick}`, "With your email and a screenshot")}<div class=rule></div></div>`;
const stories = {
  announce: story("The Community Draw", "Win a<br>Yaqeen piece.", "Join the community and enter the draw. Free.", `<div class=pill>See how</div>`, 124),
  steps: story("How to enter", "Three steps.", "", steps, 150),
  dm: story("Last step", `DM us<br><em>community</em>${tick}`, "Send it with the email you used and a screenshot showing you follow the Channel.", "", 160),
  reminder: story("Reminder", "Have you<br>sent your DM?", "Join both, then message us community. The draw is at 100 Channel followers.", `<div class=pill>Join the Channel</div>`, 150),
};
const wa = {
  "feed-draw": `${top("The Community Draw")}<div style="position:absolute;left:96px;right:96px;top:280px"><div class=k>Free to enter</div><div class=h style="font-size:122px;margin-top:34px">Win a<br>Yaqeen piece.</div><div class="rc plate" style="margin-top:46px">${row("01  You are here", "Follow the Channel")}${row("02  Join the email community", "yaqeencollective.com/community")}${row(`03  DM us community${tick}`, "On Instagram, with your email")}<div class=rule></div></div></div>${foot(70, "Draw at 100 Channel followers", "yaqeencollective.com")}`,
};
(async () => { const b = await chromium.launch(); const out = "public/media/community/draw"; fs.mkdirSync(out, { recursive: true });
  const shoot = async (name, h, html) => { const p = await b.newPage({ viewport: { width: 1080, height: h } }); await p.setContent(`<!doctype html><meta charset=utf-8><style>${BASE}body{width:1080px;height:${h}px}</style>${foil(html)}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${name}.png` }); await p.close(); };
  for (let i = 0; i < N; i++) await shoot(`feed-${i + 1}`, 1350, feed(slides[i], i + 1));
  for (const [k, html] of Object.entries(stories)) await shoot(`story-${k}`, 1920, html);
  for (const [k, html] of Object.entries(wa)) await shoot(k, 1350, html);
  await b.close(); console.log("done"); })();
