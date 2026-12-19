# Founder questionnaire: everything I need from you to open the shop

Answer in one reply (copy this, fill the blanks). It replaces the scattered lists in the older docs. Nothing here is legal advice; I have drafted privacy, terms, cookies, returns and shipping pages in `data/legal.json` to UK consumer law (14-day cancellation, standard delivery refunded, refund within 14 days of return). They stay hidden until you approve, so leaving a blank only delays the pages, never breaks the site.

## A. Who you are (goes on the site; I will not invent any of it)
1. **Legal trading name** (sole trader: your full name "trading as Yaqeen Collective"; or company: registered name): ________
2. **Structure:** sole trader / limited company (company number and registered office if a company): ________
3. **Contact address customers can write to** (UK law expects a geographic address; a home address is shown publicly, so use a business or registered address if you have one): ________
4. **ICO data protection fee:** paid / exempt / not sure (I will check what applies; it is a small annual fee for most traders): ________
5. **Confirm you are NOT VAT-registered** (so the site says nothing about VAT): yes / no.

## B. Policy decisions (my recommendation first; reply "accept all" if you agree)
6. **Dispatch time:** orders leave within 1 to 3 working days. Accept / change to ____. (Only promise what you can keep with a full-time job.)
7. **Courier name** (shown only if you want it): ________
8. **Delivery estimate wording** (for example "usually 2 to 4 working days after dispatch"), or leave blank and the site gives no estimate: ________
9. **Returns:** change of mind within 14 days of receipt; customer pays return postage; faulty or wrong item refunded including postage; refund within 14 days of getting the item back. **Accept / change.**
10. **Data retention** (I propose: order records 6 years for tax and accounts; contact messages 12 months): accept / change.
11. **Support hours and reply time** you can truly meet (default none stated): ________
12. **Processors named in the privacy page:** Supabase (database), Vercel (hosting), Stripe (payments), Resend (email). Accept / remove any.

## C. Money and stock (these only you can do)
13. **Prices, delivery price (£3.95 provisional) and free-delivery threshold (£50 provisional):** confirm or change in `/admin/settings`, then tick Approved.
14. **Count physical stock** in `/admin/inventory` (phone friendly). Nothing is purchasable until counted; I never import Shopify quantities. Count the launch lines first: Al Bahr, Al Safa, Al Sitr, Al Zaytun, Al Fiddah, Al Raml, kufis, thobes. Leave anything unconfirmed blank.
15. **Products you do not want on sale at launch** (they stay in the private or coming-soon area, with no dates): ________

## D. Accounts only you can open or authorise
16. **Stripe live activation:** https://dashboard.stripe.com/account/onboarding (business type, personal ID, bank account for payouts; takes 1 to 3 working days to review).
17. **Vercel Spend Management:** Vercel > Team Settings > Billing > Spend Management; budget 30 USD, "Pause production deployments" on, email alerts on.
18. **Production secrets** (Vercel > Project > Settings > Environment Variables, Production, Sensitive on): `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RATE_LIMIT_SALT`, `CRON_SECRET`. Stripe live keys only after step 16 and my go-ahead. Never paste them in chat.
19. **A phone test** in Stripe test mode on the preview, and your photographs for the launch lines (`/admin/media`).

Later, after launch and not blocking it: Google OAuth credentials for Gmail, creator and B2B approvals, Higgsfield spend approval.
