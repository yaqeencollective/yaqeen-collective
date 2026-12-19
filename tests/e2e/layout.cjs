/* Layout integrity at all six widths: overflow, broken images, touch targets, text clipping, hero contrast across frames. */
const { VIEWPORTS, ROUTES, check, open, go } = require("./lib.cjs");

const TARGETS = `() => {
  const out = [];
  document.querySelectorAll('a[href],button,input:not([type=hidden]):not(.sr-only),select,textarea,summary,[role=button]').forEach((e) => {
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none' || e.closest('[inert],[aria-hidden=true]') || e.classList.contains('sr-only')) return;
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || (r.width <= 1 && r.height <= 1)) return;
    if (e.tagName === 'A' && e.closest('p,li > p') && cs.display === 'inline') return; // inline text links (WCAG 2.5.8 exception)
    // hit area may come from a pseudo-element (quick add): measure that too
    const after = getComputedStyle(e, '::after');
    const bleed = after.position === 'absolute' ? Math.abs(parseFloat(after.top) || 0) + Math.abs(parseFloat(after.bottom) || 0) : 0;
    const w = r.width + bleed, h = r.height + bleed;
    if (w >= 44 && h >= 44) return;
    // WCAG 2.5.8 "equivalent": a duplicate link whose destination is also offered by a >=44px link (a card's photo and its title),
    // or a checkbox inside a >=44px label, is not a separate target.
    const href = e.getAttribute('href');
    if (e.tagName === 'A' && href && [...document.querySelectorAll('a[href]')].some((o) => { if (o === e || o.getAttribute('href') !== href) return false; const q = o.getBoundingClientRect(); return q.width >= 44 && q.height >= 44; })) return;
    if (e.tagName === 'INPUT' && e.closest('label')) { const q = e.closest('label').getBoundingClientRect(); if (q.height >= 44) return; }
    out.push((e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30) + ' ' + Math.round(w) + 'x' + Math.round(h));
  });
  return out;
}`;

module.exports = async function layout(browser) {
  for (const vp of VIEWPORTS) {
    const S = `layout ${vp.name}`;
    const { ctx, page, errors } = await open(browser, vp);
    const overflow = [], broken = [], small = [], clipped = [];
    for (const r of ROUTES) {
      await go(page, r, 500);
      const res = await page.evaluate(`(async () => {
        const over = document.documentElement.scrollWidth > innerWidth + 1;
        const imgs = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).length;
        const clip = [...document.querySelectorAll('h1,h2,h3,p,a,button,span,label')].filter((e) => {
          const cs = getComputedStyle(e);
          return cs.overflow === 'hidden' && cs.textOverflow !== 'ellipsis' && !cs.webkitLineClamp && cs.display !== 'inline' && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && !e.closest('[data-slide],.slider,.fold,.sr-only') && e.children.length === 0;
        }).length;
        return { over, imgs, clip, targets: (${TARGETS})() };
      })()`);
      if (res.over) overflow.push(r);
      if (res.imgs) broken.push(r);
      if (res.clip) clipped.push(r);
      if (vp.mobile) res.targets.forEach((t) => small.push(`${r}: ${t}`));
    }
    check(S, "no horizontal overflow on any route", overflow.length === 0, overflow.join(", "));
    check(S, "no broken images", broken.length === 0, broken.join(", "));
    check(S, "no clipped text", clipped.length === 0, clipped.join(", "));
    if (vp.mobile) check(S, "touch targets >= 44px", small.length === 0, [...new Set(small)].slice(0, 6).join(" | "));
    check(S, "no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
};

/** Hero contrast: seek the video through its loop and measure the brightest part of the background behind the headline. */
module.exports.heroContrast = async function heroContrast(browser) {
  for (const vp of [VIEWPORTS[1], VIEWPORTS[5]]) {
    const S = `hero-contrast ${vp.name}`;
    const { ctx, page } = await open(browser, vp);
    await go(page, "/", 1200);
    const dur = await page.evaluate(() => document.querySelector("section video")?.duration || 0);
    if (!dur) { check(S, "hero video loaded", false, "no video duration (poster only?)"); await ctx.close(); continue; }
    await page.evaluate(() => { document.querySelector("section video").pause(); document.querySelectorAll(".hero-copy").forEach((e) => (e.style.visibility = "hidden")); });
    let worst = 99;
    for (const f of [0.05, 0.25, 0.5, 0.75, 0.95]) {
      await page.evaluate(async (t) => { const v = document.querySelector("section video"); v.currentTime = t; await new Promise((r) => v.addEventListener("seeked", r, { once: true })); }, dur * f);
      await page.waitForTimeout(150);
      const box = await page.evaluate(() => { const r = document.querySelector("section h1").getBoundingClientRect(); const c = document.querySelector("section .hero-copy").getBoundingClientRect(); const top = Math.max(0, r.top); return { x: Math.max(0, r.left), y: top, w: Math.min(innerWidth - Math.max(0, r.left), c.width), h: Math.max(8, Math.min(innerHeight - top, c.bottom - top)) }; });
      const png = (await page.screenshot({ clip: { x: box.x, y: box.y, width: box.w, height: box.h } })).toString("base64");
      const ratio = await page.evaluate(async (b64) => {
        const img = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob());
        const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext("2d"); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, img.width, img.height).data; const L = [];
        const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        for (let i = 0; i < d.length; i += 16) L.push(0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]));
        L.sort((a, b) => a - b); const p95 = L[Math.floor(L.length * 0.95)];
        return 1.05 / (p95 + 0.05);
      }, png);
      worst = Math.min(worst, ratio);
    }
    // large headline needs 3:1, supporting line 4.5:1: report the worst 95th-percentile background against white
    check(S, "white text vs brightest 5% of background >= 4.5:1 across the loop", worst >= 4.5, `worst ${worst.toFixed(2)}:1`);
    await ctx.close();
  }
};
