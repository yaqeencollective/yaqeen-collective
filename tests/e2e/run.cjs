/* npm run e2e [suite...]   suites: journey layout a11y motion resilience gesture step17  (default: all)
 * Exits non-zero on any failure. Records nothing; see record.cjs for interaction videos. */
const { launch, results } = require("./lib.cjs");

const SUITES = {
  journey: (b) => require("./journey.cjs")(b),
  layout: async (b) => { const l = require("./layout.cjs"); await l(b); await l.heroContrast(b); },
  a11y: (b) => require("./a11y.cjs")(b),
  motion: async (b) => { const m = require("./motion.cjs"); await m(b); await m.reduced(b); },
  resilience: (b) => require("./resilience.cjs")(b),
  gesture: (b) => require("./gesture.cjs")(b),
  step17: (b) => require("./step17.cjs")(b),
  winter: (b) => require("./winter.cjs")(b),
  admin: (b) => require("./admin.cjs")(b),
  landing: (b) => require("./landing.cjs")(b),
  intl: (b) => require("./intl.cjs")(b),
  winterdrop: (b) => require("./winterdrop.cjs")(b),
  outreach: (b) => require("./outreach.cjs")(b),
  seo: () => require("./seo.cjs")(),
  hero: (b) => require("./hero.cjs")(b),
  "stress-content": (b) => require("./stress.cjs").content(b),
  "stress-bag": (b) => require("./stress.cjs").bag(b),
  "stress-interaction": (b) => require("./stress.cjs").interaction(b),
  "stress-pinned-bar": (b) => require("./stress.cjs").pinnedBar(b),
  "stress-failures": (b) => require("./stress.cjs").failures(b),
  "stress-compat": (b) => require("./stress.cjs").compat(b),
};

(async () => {
  const want = process.argv.slice(2);
  const names = want.length ? want : Object.keys(SUITES);
  const browser = await launch();
  for (const n of names) {
    if (!SUITES[n]) { console.error("unknown suite", n); process.exit(2); }
    console.log(`\n== ${n} ==`);
    await SUITES[n](browser).catch((e) => { results.push({ suite: n, name: "suite crashed", ok: false, detail: e.message }); console.log("  FAIL [" + n + "] crashed: " + e.message.split("\n")[0]); });
  }
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  failed.forEach((f) => console.log(`  FAIL [${f.suite}] ${f.name} -> ${f.detail}`));
  process.exit(failed.length ? 1 : 0);
})();
