# Growth playbook: Ramadan 2027, creators and affiliates

Operating rules, not marketing copy. Nothing here has been sent or published. Any message drafted for a creator goes to the founder first.

## Timeline (dates are expected, confirm by moon sighting)
Ramadan 1448 expected Monday 8 Feb 2027 (possibly 9 Feb). Eid al-Fitr expected 9 or 10 March 2027. The 11 checkpoints from 21 Dec 2026 are seeded in `content_plan` (migration 015) and editable at `/admin/growth`.

Critical path: stock counted, legal pages approved, production live (Vercel Pro, live Stripe, DNS) by early January. Creators need product in hand about 4 weeks before Ramadan, so **gifted items ship in the first half of January at the latest**, which needs counted stock.

## Creator and affiliate programme
1. **Qualify** (record in `/admin/growth`, status prospect): real account, audience that fits modest menswear and Islamic essentials, content is consistent with the brand, no controversial content, UK audience share where visible, engagement that looks organic. Judge from what is public; do not scrape or buy lists.
2. **Agree in writing** before any gift or code: gifted item, whether commission applies (rate in %), what they will post, that posts must be labelled as advertising, usage rights, and that either side can end it. Record the rate in the creator row only after it is agreed (status agreed).
3. **Give a link**: `https://<site>/?ref=<code>`. The code is remembered in the visitor's browser for 30 days and credited at checkout; it does not change the price. Orders credit only once the creator is Agreed or Active, and revenue is shown after refunds.
4. **Pay by hand** from the Commission due figure under the written agreement, after the return window. No payout is automated. Keep invoices or records for your accounts.
5. **Private gifting**: use `/gift/[token]` links (single-use, no payment, no obligation to post). Tell creators any post made in return for a gift is an ad.

## UK disclosure (verify with the ASA and CMA before launch)
Secondary-source summary, Oct 2026: affiliate links and gifted items given with an expectation of posting count as advertising; posts need a clear label such as "Ad" up front; brands can be liable for creators' undisclosed ads. Put the label requirement in every agreement. This is not legal advice.

## Outreach template (DRAFT for founder approval; do not send)
> Salaam [Name], I'm [Founder] from Yaqeen Collective, a British Muslim lifestyle brand (menswear and everyday Islamic essentials). I've enjoyed your [specific real post]. We'd like to gift you [item] and talk about a simple partnership ahead of Ramadan. No obligation either way. If you're interested, I'll send the details in writing, including how disclosure works. Jazakallahu khayran.

Fill the bracketed parts from the creator's real content; never invent compliments or claims.

## Low-cost acquisition, in order
1. Existing audience: Instagram and TikTok accounts already live (`site.json social`), a Ramadan waiting list (`/ramadan`, consent separate).
2. Email to opted-in subscribers only (none yet; consent rules in `lib/crm/events.ts`).
3. Creators on agreed terms (above).
4. Reviews: import genuine Judge.me reviews (31 held pending in the database; approve in the dashboard before they show). Never author reviews.
5. Search: sitemap and Merchant feed are ready; submit after DNS cut-over.
Paid ads only after the above and only with a cap you set.

## Cost control
No agent may spend until you raise the overall and per-agent limits at `/admin/insights`; the database refuses spend above them. Current limit £0. Recurring cost minimum is in `docs/COSTS.md`.

## Known gap: attribution accuracy
Credit relies on the visitor's browser keeping the code and on the Stripe checkout carrying it. Visitors who clear storage, switch device or buy later on another device are not credited. The 30-day window and last-link wins. Treat figures as a floor.
