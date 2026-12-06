# Real-device verification checklist

Nothing below has been tested on real hardware. Everything so far ran in headless Chromium (desktop emulation of phone sizes, touch and orientation). Firefox and WebKit were **not** installed in the build environment, so Safari and Firefox behaviour is unverified. Tick these on the Vercel preview (or production) with real devices.

## iPhone (Safari, latest iOS, plus one version back if possible)
- [ ] Home: hero shows the model in frame in portrait and when rotated; video plays muted and loops; Low Power Mode shows the poster without a broken frame
- [ ] Pull-to-refresh and the rubber band at the top do not leave the hero offset
- [ ] Menu, search and bag open from the icons; bag sheet drags, flicks and dismisses with a thumb; safe area under the bag and the product buy bar clears the home indicator
- [ ] Product page: gallery swipes one photo at a time; **the pinned buy bar appears flush at the bottom once Add to bag has scrolled away** (fixed in Part 2; confirm on iOS); size and colour selection; zoom viewer opens from the tapped photo and closes with a swipe or the X
- [ ] Back (button and edge-swipe) from a product returns to the same place in the collection
- [ ] Text size set to Larger Text: menu and bag stay inside the screen
- [ ] Form fields do not zoom the page on focus; keyboard does not cover the submit button
- [ ] Page transitions: Safari 18+ morph of the product photograph; older Safari shows a plain fade

## Android (Chrome, a mid-range phone is the important one)
- [ ] All of the above, plus scroll smoothness through the home page on a mid-range phone (hero drift, scroll-revealed collection photos)
- [ ] Add to bag then checkout path ("Email us to order" until payments are live)
- [ ] Data Saver on: hero stays a still image
- [ ] Samsung Internet if available

## Desktop
- [ ] Safari (macOS) and Firefox: View Transition fallbacks (plain fade), cursor drift on photographs, magnetic buttons, scroll-driven effects (Firefox has no `animation-timeline`: headings and photos must simply appear)
- [ ] Large monitor (2560 wide): hero, collection tiles and footer composition
- [ ] Keyboard only: Tab to Add to bag, Enter, Escape, focus returns; skip link
- [ ] Screen reader pass (VoiceOver) on product and bag

## After the domain moves
- [ ] Rich Results Test on a product URL, Search Console sitemap, Merchant Center feed, redirects from the old Shopify URLs (docs/SEO.md)
- [ ] Core Web Vitals field report after about 28 days of traffic
