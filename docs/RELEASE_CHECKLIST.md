# Release and risk checklist (26 Dec 2026)

**Verified** = observed in this audit. **Assumed** = believed from documentation or config but not observed. **Open** = needs action.
| Area | Finding | Level |
|---|---|---|
| Admin authentication | Every `/api/admin/*` route file uses `withAdmin` (scan: none without); unauthenticated calls answer 401 or 403 (route tests) | Verified |
| Sign-in | Magic link works; site URL and redirect list fixed (founder confirmed) | Verified earlier |
| Secrets | No secret patterns in the tree or history outside placeholders (`sk_live_...` only in a 1st-commit example file); `NEXT_PUBLIC_` holds only public values; npm audit 0 vulnerabilities | Verified |
| Database security | Supabase security advisor: one warning, leaked-password protection off (not used: sign-in is magic link) | Verified; low |
| Payment handling | Server computes every price; browser sends only ids, quantities, destination; tests refuse tampering; webhook is the only order creator; Production holds a TEST key and no webhook secret, so it cannot take payments | Verified |
| Customer data | Collection closed on Production (503 with support address); personal data tables admin-only; international and Winter Drop add no open collection | Verified |
| Gmail | Scopes `gmail.readonly` and `gmail.compose` only; no send function in code; token sealed | Verified earlier |
| Automatic email | None: no outreach send path; the weekly owner report is not scheduled | Verified |
| Backups | Backup and restore procedure documented; **never tested** | Open (founder, needs their DB URL) |
| Privacy and legal | Legal pages drafts; contact address, business type and ICO status not provided; retention period proposed (12 months) not confirmed | Open (founder) |
| International customs | EU duty EUR 3 from 1 July 2026 recorded from official announcements; handling fee amount unconfirmed; US, Gulf and others unverified; all destinations off | Open |
| Promotions | The Yaqeen Gift: free-entry route, ASA CAP section 8 and platform rules to be checked by a professional before launch; nothing published | Open |
| Advertising disclosure | Gifted and affiliate content must be disclosed (policy in the plan); no posts live | Assumed |
| Hydration error | #418 on mobile home first load; recovers; cause unknown | Open, low |
| Brand | Name collision with Yaqeen Institute (separate organisation): avoid implied affiliation in copy and outreach | Flag |
Release order for the first sale: stock counted, legal approved, prices and shipping approved, live Stripe key and webhook secret, `COLLECT_CUSTOMER_DATA=on`, deploy from git, one real order and refund, then announce.
