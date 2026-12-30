/* Follower-milestone artwork: "100 followers. Our first giveaway." (the launch slide), the "100 strong" card for the day it is true, and an editable template for later milestones.
   Feed 1080x1350 and Story 1080x1920. Prizes are never printed on the cards: they are announced only once stock and cost are confirmed. Flat black, ivory and charcoal with one flat gold. Run: node scripts/render-milestone.cjs */
const { fs, chromium, top, foot, shot } = require("./lib/cream.cjs");
const out = "public/media/community/milestone";
const MILESTONES = [{ n: "100", kick: "Our first giveaway", sub: "Follow the Channel. Share it with family and friends. Entry details to follow." },
  { n: "250", kick: "The next milestone", sub: "Help us reach it. Details to follow." }, { n: "500", kick: "The next milestone", sub: "Help us reach it. Details to follow." }, { n: "1,000", kick: "The next milestone", sub: "Help us reach it. Details to follow." }];
const card = (m, h, theme) => { const story = h > 1500; const big = m.n.length > 3 ? 400 : 520;
  return `${theme}${top()}<div style="position:absolute;left:96px;right:96px;top:${story ? 470 : 290}px"><div class=k>${m.kick}</div><div class=h style="font-size:${story ? big + 40 : big}px;line-height:.86;margin-top:${story ? 40 : 20}px"><em>${m.n}</em></div><div class=h style="font-size:${story ? 150 : 128}px;margin-top:${story ? 10 : 0}px">followers.</div><div class=s style="font-size:${story ? 40 : 36}px">${m.sub}</div></div>${foot(story ? 96 : 70, "Yaqeen Collective", "Follow the Channel · link in bio")}`; };
const reached = (h, theme) => { const story = h > 1500; return `${theme}${top()}<div style="position:absolute;left:96px;right:96px;top:${story ? 520 : 330}px"><div class=k>Alhamdulillah</div><div class=h style="font-size:${story ? 230 : 200}px;margin-top:40px">100<br><em>strong.</em></div><div class=s>Our first community milestone. The giveaway begins.</div></div>${foot(story ? 96 : 70, "Yaqeen Collective", "Follow the Channel · link in bio")}`; };
(async () => { const b = await chromium.launch(); fs.mkdirSync(out, { recursive: true });
  for (const h of [1350, 1920]) { const tag = h > 1500 ? "story" : "feed";
    for (const [i, m] of MILESTONES.entries()) await shot(b, out, `${tag}-${m.n.replace(",", "")}`, h, card(m, h, i === 2 ? "<!--stone-->" : ""));
    await shot(b, out, `${tag}-100-reached`, h, reached(h, "<!--stone-->")); }
  await b.close(); console.log("done"); })();
