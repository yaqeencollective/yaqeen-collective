# Master completion checklist (28 Dec 2026). Status words: Planned, In development, Built, Tested, Deployed, Activated, Verified in production, Blocked.
Production now: `main` deploys READY (fix after a failed build, 27 Dec). Applied migrations: through 031. NOT applied: 022, 023, 032. Public data collection, checkout and all agent sending: OFF.

## Winter Collection (priority)
| Item | Status |
|---|---|
| /winter-drop route, gallery (12 concept photos, swatches, swipe, zoom), concept label | Built, Tested (browser), Deployed (hidden on Production until made public) |
| Size buttons S to XXL, garment length per size, expandable size guide, Find my size (ft/in and cm, existing-garment comparison, runs in browser, nothing stored) | Built, Tested; ON THE BRANCH, not deployed |
| Size guide editable in Admin > Winter Drop (cm, auto ft/in, draft vs confirmed, availability) | Built, Tested; branch only. Seeded as DRAFT: customers see no lengths until you confirm |
| Quantity control, "Secure your pre-order" CTA, sticky mobile bar, terms block | Built, Tested; branch only. CTA disabled until pre-orders are opened |
| Free registration (email, colour, size required; name optional; separate marketing consent; intent question) | Built, Tested, Deployed; registration CLOSED (privacy gate) |
| Pre-order checkout: dashboard price, delivery estimate, per-variant capacity, release on expiry | Built, Tested (mocks and real database); needs migration 032 applied. Not deployed |
| Refund releases pre-order capacity automatically | Planned |
| Pre-order confirmation email wording | Planned (templates exist, pre-order text to add) |
| Duplicate-payment protection, idempotent webhook, expiry release | Verified in existing tests; late-payment-after-expiry re-check exists in commit_reservation |
| Purchasing plan (13-garment plan: 3 modelling kept apart from 10 customer units; allocations; registrations; supplier sheet CSV) | Built, Tested; branch only |
| Free-registration discount (£5 / £49.99), unique codes, redemption and stacking controls | PLANNED, not built. The page makes no discount promise until this exists |
| Homepage Winter feature and nav link (public-gated) | Deployed; shows nothing until the campaign is public |
| Catalogue variants match the offer (Black, Grey, Navy; XL/XXL price) | BLOCKED: live variants are Obsidian Black, Charcoal Grey and Desert Taupe (no Navy), XL/XXL at 59.99. Needs a data fix you approve |

## Agents, CRM, email, wider site
| Item | Status |
|---|---|
| 6 rules workflows + weekly report scheduled | Activated, Verified in production (8 of 8 first runs OK) |
| B2B prospecting + contact discovery | Deployed; run once live (2 prospects, no drafts yet); improved contact discovery Deployed but not yet re-run |
| Founder briefing, quote comparison | Deployed, Activated (rules) |
| Creator, Shaykh, supplier discovery, SEO, competitor, retention workflows | Planned (creators needs migration 022) |
| CRM record unification, subscriber benefits, unsubscribe preferences centre | Planned |
| Email templates (8 kinds) | Built, Tested; the other ~10 workflows Planned; sending OFF |
| Yaqeen List redesign (home, footer, community, cart, prompt) | Deployed, Verified in production |
| Notify-me for unavailable products | Deployed (form closed until interest collection opens) |
| Hydration error #418 on mobile home | Open |
| Analytics events for winter colour, size, pre-order start | Built, branch only |
| Today dashboard (approvals, outreach, winter demand/intent, restock, runs) | Deployed |
| Revenue, profit and delivery panels requested for Today | Planned |
