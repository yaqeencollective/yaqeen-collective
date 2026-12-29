# Winter Collection waiting list: privacy wording and what is still needed (26 Dec 2026)

Draft for founder approval. Not legal advice; have it checked by a qualified person (the UK ICO's free guidance and self-assessment tools are the cheapest route). Nothing here is public until `data/legal.json` `approved` is true and the site shows it at `/pages/privacy`.

## What the form collects (and why)
| Data | Why | Required |
|---|---|---|
| First name | To address you personally | yes |
| Email | To contact you about this collection | yes |
| Height, usual size, preferred colour, optional second colour | To plan which sizes and colours to order and offer you the right one first | yes (second colour optional) |
| Source (Instagram, TikTok, WhatsApp, link or QR) and optional campaign/referral tag | To learn which channel brought you here | automatic |
| Marketing consent (separate, unticked box, with version and time) | To send offers, new collections, giveaways and early access beyond this collection | no |

No payment details, no phone number, no address, no body measurements beyond height.

## Wording for the page (already live in code; shown under the form)
"We use your details only for this collection, keep them privately and delete them after 12 months. You can unsubscribe or ask us to delete your details at any time: support@yaqeencollective.com."

## Wording for the privacy notice (add a section to `data/legal.json` privacy page once the entity details are filled)
**Waiting list for a collection.** If you join a waiting list we collect your first name, email address, height, usual size and colour preference(s), and which channel you came from. We use this to (1) plan how many of each size and colour to make or buy, (2) tell you about this collection and give you early access and introductory pricing, and (3) understand which of our channels work. Our lawful basis for (1) and (2) is our legitimate interest in running the business and answering your request to hear from us; for any wider marketing (offers, other collections, giveaways) it is your consent, which is a separate tick-box you can leave empty. We do not sell your data. We share it only with the service providers that run our website and database, under their data-processing terms: Vercel (website hosting) and Supabase (database). We plan to use Resend to send you emails about this collection; we will update this notice before we do. (Decided with the founder 27 Dec: Google/Gmail is not named here because waiting-list details are not processed through Gmail.) We keep waiting-list details for 12 months from registration and then erase the personal fields. You can ask us to see, correct or delete your data, object, or withdraw consent at any time, using the unsubscribe link in any email or support@yaqeencollective.com. If you are unhappy you may complain to the Information Commissioner's Office (ico.org.uk). Our emails always include an unsubscribe link.

Emails to people who only joined the list are limited to this collection (service-style messages). Marketing emails go only to people who ticked the separate consent box (PECR).

## Exactly which business details are missing
1. **Registered or correspondence address** (`entity.address` is empty). The privacy notice must give a way to contact the controller; a PO box or registered-office service is acceptable if you prefer not to publish your home address.
2. **Confirmation of trading status**: the business is named "Yaqeen Collective" (sole trader; the owner's personal name is deliberately not published). Confirm that is correct, or give the company name and number if incorporated.
3. **ICO data-protection fee**: confirm whether you have paid/are exempt (most organisations processing customer data for business purposes must pay; sole traders usually £40 per year or less by direct debit). I cannot check this register for you; it is your decision and payment.
4. **Retention periods**: confirm 12 months for waiting-list data (this is a proposal) and 6 years for order records.
5. **Approval**: set `approved` to true in `data/legal.json` after the above, and have the notice read by a qualified person.
6. **Processors**: confirm you are happy to name Vercel, Supabase, Resend and Google in the notice (Resend is not used for sending yet).

Until 1, 2 and 5 are done the form stays closed on Production (`COLLECT_CUSTOMER_DATA` unset) and the page shows "Our privacy notice will be published before registration opens."

## Founder answers recorded 27 Dec 2026
- Retention: 12 months (confirmed).
- Services: name them honestly, separating those in use now (Vercel, Supabase) from planned (Resend); Google only where customer data actually passes through Gmail (not the waiting list).
- ICO fee: NOT yet paid or checked. Steps: ico.org.uk, 'Data protection fee', complete the free self-assessment, then pay (about £47 to £52 a year, less by direct debit; check the current amount). Registration stays closed until done.
- Still needed: how you trade (sole trader or company) and the correspondence address.
