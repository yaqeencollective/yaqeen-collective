# Creator, partner and sponsorship research (11 Dec 2026)

## Honest status
The research tools in this environment could read search-result summaries but **could not open the pages themselves** (the network allowlist blocks the sites, DNS failure; checked with a fetch agent on 11 Dec). So nothing below is verified, **no contact detail has been recorded, and no prospect has been added to the CRM**. The CRM refuses a prospect without two sources that were actually read, and this file does not weaken that rule. Follower counts, engagement and audience demographics are unknown for every lead and must stay unknown until someone reads them from the platform.

To turn a lead into a prospect: open the pages yourself (or allow the hosts and ask for a re-fetch), then use Add a prospect on `/admin/acquisition` with two sources and a note of where any business contact was published.

## Leads from public search results (unverified, nothing contacted)
| Lead | Why it might fit | What was seen | Not known |
|---|---|---|---|
| Salma Masrour (creator, fashion and travel) | Modest styling audience; scarf and shemagh styling | An interview page on SheerLuxe describing her modest-outfit styling: https://sheerluxe.com/life/me-my-faith-salma-masrour | Handle, audience, contact, whether she works with brands |
| Saeedah Haque (modest fashion label, "hoodie abayas") | UK modest-fashion founder with an audience in our category | A Yahoo Lifestyle article: https://au.lifestyle.yahoo.com/woman-designed-viral-hoodie-abaya-031603172.html | A competitor-adjacent brand, so a collaboration would need a clear reason; handle, contact |
| Selhaya (new British modestwear brand) | Prayer-oriented pieces; possible co-gifting | Islam Channel and Retail Times pieces: https://islamchannel.tv/?p=20983 , https://retailtimes.co.uk/new-british-fashion-brand-selhaya-launches-to-meet-growing-demand-for-modestwear/  | Whether they want partners; contact |
| Islam Channel (broadcaster) | Paid programme sponsorship and advertising, not a creator | A search summary said advertising enquiries go to a sales address on its advertising page: https://islamchannel.tv/?p=1039 | The address was not read from the page; prices not seen; paid, so a founder budget decision |
| UK online Quran academies (Mishkah Academy, Riwaq Al Quran, Kalimah Center, Qiratul Quran) | Possible partner or gifting route for students and teachers | Their own site pages appeared in results (for example https://mishkahacademy.com/uk/hifz-classes) | Whether any wants a product partnership; these are commercial schools, so approach carefully and only through a published enquiry route |
| Muslim podcasts (for example Muslimedium, The Muslim Vibe, MuslimCentric, The Mindful Muslim) | Sponsor or gift to hosts | Appear in directory listings (https://podcast.feedspot.com/uk_islamic_podcasts/) | Contact, reach, whether they take sponsors; directory pages are not evidence of sponsorship terms |

Not a lead: Mubarak London (Islamic gifting company) is a competitor.

## Hifdh Club (founder-provided relationship)
Hifdh Club is the founder's own Quran teacher, so it is entered as `relationship = founder_provided`, not as a cold prospect. Nothing about its audience, size or commercial terms is known to us; do not infer any.
**Simple proposal to put to them (founder to edit and send personally; nothing is promised or sent by the system):**
1. *Gift, no strings.* Yaqeen offers a product from the current range as a thank-you for their teaching, with no expectation of a post or review. Product, quantity and cost are chosen and approved by the founder under the gifting limits.
2. *Optional, only if they want it.* A simple affiliate arrangement: a personal link and, if agreed in writing, a commission on goods (rate and window set by the founder, for example in the Affiliates tab), paid by the founder by hand. If they promote it they must say plainly that it is a paid or gifted partnership.
3. *Optional community idea.* A short, accurate note for their community describing the product using only the catalogue's own wording, reviewed by them first. Any Quran or hadith used needs a named source they have checked.
4. *What we need from them:* whether they are interested at all, who to speak to, and how they prefer to be contacted.
**Founder to supply before anything is sent:** their name for the club and the right contact, anything they have told you they want, the product you want to gift, your gifting limits, and the commission rate if you want one. Everything else in the system stays blank until then.

## Podcast and sponsorship proposal template (no prices invented)
- Ask for their media kit or sponsorship page; do not assume a rate.
- Compare cost per expected order only from figures they state, and label any estimate as an estimate.
- A sponsorship is a paid arrangement: it must be disclosed on air or in the post, recorded in the expenses ledger, and approved by the founder before commitment (a commercial commitment is a founder decision).
- Prefer a trial: one gifted product and one short, honest mention, measured with a link or code, before any paid slot.
- Template: "Assalamu alaykum [name]. I'm [founder] from Yaqeen Collective, a UK business making [product description from the catalogue]. I enjoy [specific episode or post, named]. Would you be open to hearing about [gift / a short sponsorship trial]? There is no obligation and no expectation of a mention. If it's not for you, just say and I won't write again. Reply to support@yaqeencollective.com." (Every bracket is filled by the founder from something real.)

## Re-run rule
`needsRefresh()` treats research as stale after 90 days. Before the Creator Discovery Agent is switched on, it must be given only prospects it can cite, and its output goes through `validateProspect()`; a prospect that fails stays out.
