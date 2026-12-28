# Yaqeen permanent email and communication style guide (founder standard, 28 Dec 2026)
Applies to every email template, marketing communication, CRM workflow and AI-generated campaign. When a campaign brief arrives later, adapt this voice to it; do not replace it. The compact machine version is `src/lib/brand-voice.ts` (appended to every model call). Templates: `src/lib/email-design.ts` (design system), `campaign-emails.ts` (list and service mail), `email-templates.ts` (order mail).

## Identity
Yaqeen Collective is a premium Islamic clothing and lifestyle brand centred on modesty, quality, simplicity and certainty. Editorial sophistication of premium fashion, commercial clarity of good e-commerce, an entirely original Yaqeen voice. Visual: black, charcoal, soft white, the existing Arabic mark, clean sans-serif, generous spacing, subtle accents only. No copied designs, no AI-poster promotions, no gold effects, emojis, fake urgency, unnecessary badges.

## Personality
Human, thoughtful, confident, premium, understated, warm, authentic, informative, commercially effective. The reader should feel a real person who understands the brand and community wrote it. Natural British English.

## Rules
Say the purpose immediately. Short paragraphs, clear hierarchy. Only genuinely useful information; no filler or padding. Verified product detail only. Explain benefits naturally. One primary call to action; make the next step obvious. Personalise only with reliable data, with natural fallbacks. Proofread subject, preview text and body. No repetition or awkward variables. Do not lengthen an email to sound informative.

## Avoid
"Elevate your wardrobe", "unparalleled luxury", "perfect blend of tradition and modernity", "embark on a journey", "we're thrilled to announce", "crafted to perfection", "redefining elegance", "unveiling sophistication", "don't miss out", "ultimate lifestyle companion". Also: repeated dramatic one-line sentences, unnecessary em dashes, exaggerated adjectives, rhetorical questions, artificial storytelling.

## Islamic identity and etiquette
"Assalamu alaykum" where personal and relevant; with no first name, "Assalamu alaykum," alone (never "there" or "dear customer"). "JazakAllahu khayran" for real gratitude. Not forced into every email. No religious guilt or pressure, no unverified quotations; any reference accurate and respectful.

## By type
- Transactional (confirmations, pre-order, registration, refunds, dispatch): inform and reassure; customer details, products, quantities, costs, delivery, next steps; no promotions.
- Product launches: lead with the product; verified characteristics, colours, sizing, relevant price, good photography.
- Promotions: simple offer; genuine price, discount, eligibility, timeframe, next step. Urgency only from real deadlines or real capacity. Never invent shortages or savings.
- Founder communications: written from Valerio only where genuine, about real updates; never impersonate or invent experiences.
- Retention: relevant to previous purchases or expressed interest.
- Subject lines: clear, accurate, concise. Preview text complements and never repeats the subject. No shouting, clickbait or exclamation marks.
- Calls to action (choose by journey): Explore the collection, Secure your pre-order, Discover the range, Shop the collection, Find your size, View your order, Track your delivery, Get early access, View available colours, Discover what's new. Every link must work.

## Never invent
Fabric composition, quality claims, manufacturing origin, prices, discounts, stock, delivery dates, reviews, religious endorsements, partnerships. If unknown, omit or ask for verification. (Cashmere or any other fabric is mentioned only once the supplier has confirmed it in writing.)

## Technical standard
Real HTML text and buttons (no text inside images); 600px responsive layout; light and dark mode; plain-text alternative; alt text on every image; readable with images blocked; contrast 4.5:1; compact images. Transactional and marketing are separate: marketing needs recorded consent and an unsubscribe link and refuses to render without them. Mail someone asked for (registration, early access, the launch of the collection they registered for, restock alerts) is service mail: no marketing consent needed, but list mail still carries a working labelled unsubscribe link. Reply-to-unsubscribe is offered only if it actually works (it does not today). Prices, discounts, deadlines and availability appear only when passed in from verified, activated settings; scarcity text only from real capacity.

## AI use
Routine transactional mail uses approved templates and variables, not a paid model call. Models are for research, campaign development, copy improvement and personalisation ideas, within the existing £8 monthly and £1 daily ceilings. Every external send stays behind approval and consent.

## Quality checklist (before any email is final)
1 Purpose clear immediately. 2 Sounds human. 3 Premium Yaqeen identity. 4 Every product claim accurate. 5 Relevant to the recipient. 6 Primary CTA clear and working. 7 Nothing removable left in. 8 Works on mobile. 9 Personalisation and pricing correct. 10 Respects consent and preferences.
