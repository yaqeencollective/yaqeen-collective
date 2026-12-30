/* The Community Draw artwork: join the WhatsApp Channel and the email community, DM "community" to enter. Shared style: scripts/lib/cream.cjs. Run: node scripts/render-draw.cjs */
const { fs, chromium, top, foot, row, shot } = require("./lib/cream.cjs");
const tick = `<svg viewBox="0 0 24 24" style="width:.7em;height:.7em;vertical-align:-.04em;margin-left:.12em"><path d="M4 12.8l5.2 5.2L20 6.4" stroke="#C2A15B" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const NOTE = "Not sponsored, endorsed or administered by Instagram.";
const slides = [
  { kick: "The Community Draw", head: "Two winners.<br>A shemagh and a kufi.", sub: "Join the community. Send one message. You are in." },
  { kick: "Step 1", head: "Follow the<br>Channel.", sub: "WhatsApp. One tap from the link in our bio." },
  { kick: "Step 2", head: "Join by<br>email.", sub: "Same link. You choose what you hear from us." },
  { kick: "Step 3", head: `Message us<br><em>community</em>${tick}`, sub: "Include the email you used and a screenshot of the Channel." },
  { kick: "The draw", head: "Two winners.<br>Drawn next day.", sub: "Entries close Sunday 17 January at 21:00. We announce both winners on the Channel." },
  { kick: "The details", head: "Entry is<br>free.", rows: [["No purchase necessary", "Ever."], ["One entry per person", "Both winners are chosen at random."], ["Leave whenever you like", "Either list, at any time."]] },
];
const N = slides.length;
const dots = (n) => `<div class=dots style="bottom:128px">${slides.map((_, i) => `<i class="${i + 1 === n ? "on" : ""}"></i>`).join("")}</div>`;
const feed = (s, n) => `${top(`<span class=no>0${n} / 0${N}</span>`)}<div style="position:absolute;left:96px;right:96px;top:${s.rows ? 300 : 340}px"><div class=k>${s.kick}</div><div class=h style="font-size:${n === 1 ? 138 : n === 4 ? 146 : 140}px;margin-top:40px">${s.head}</div>${s.sub ? `<div class=s>${s.sub}</div>` : `<div style="margin-top:50px" class=rc>${s.rows.map(([a, b]) => row(a, b)).join("")}<div class=rule></div></div>`}</div>${dots(n)}${foot(70, "", n === N ? "Not sponsored by Instagram" : "Follow the WhatsApp Channel · link in bio")}`;
const story = (kick, head, sub, extra, size) => `${top()}<div style="position:absolute;left:96px;right:96px;top:470px"><div class=k>${kick}</div><div class=h style="font-size:${size || 150}px;margin-top:40px">${head}</div>${sub ? `<div class=s>${sub}</div>` : ""}${extra || ""}</div>${foot(96, "Yaqeen Collective", "Link in bio")}`;
const steps = `<div class=rc style="margin-top:52px">${row("01  Follow the Channel", "Link in bio")}${row("02  Join the email community", "Same link")}${row(`03  DM us community${tick}`, "With your email and a screenshot")}<div class=rule></div></div>`;
const stories = {
  announce: story("The Community Draw", "Two winners.<br>A shemagh and a kufi.", "Two winners. Join the community and enter the draw. Free.", `<div class=pill>See how</div>`, 124),
  steps: story("How to enter", "Three steps.", "", steps, 150),
  dm: story("Last step", `DM us<br><em>community</em>${tick}`, "Send it with the email you used and a screenshot showing you follow the Channel.", "", 160),
  reminder: story("Reminder", "Have you<br>sent your DM?", "Join both, then message us community. Entries close 17 January (24 if under 100).", `<div class=pill>Join the Channel</div>`, 150),
};
const wa = {
  "feed-draw": `${top("The Community Draw")}<div style="position:absolute;left:96px;right:96px;top:280px"><div class=k>Free to enter</div><div class=h style="font-size:122px;margin-top:34px">Two winners.<br>A shemagh and a kufi.</div><div class=rc style="margin-top:46px">${row("01  You are here", "Follow the Channel")}${row("02  Join the email community", "yaqeencollective.com/community")}${row(`03  DM us community${tick}`, "On Instagram, with your email")}<div class=rule></div></div></div>${foot(70, "Entries close 17 January (24 if under 100)", "yaqeencollective.com")}`,
};
(async () => { const b = await chromium.launch(); const out = "public/media/community/draw"; fs.mkdirSync(out, { recursive: true });
  const shoot = (name, h, html) => shot(b, out, name, h, html);
  for (let i = 0; i < N; i++) await shoot(`feed-${i + 1}`, 1350, feed(slides[i], i + 1));
  for (const [k, html] of Object.entries(stories)) await shoot(`story-${k}`, 1920, html);
  for (const [k, html] of Object.entries(wa)) await shoot(k, 1350, html);
  await b.close(); console.log("done"); })();
