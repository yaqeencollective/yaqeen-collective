# Capturing COMMUNITY Instagram DMs automatically (investigation, 31 Dec 2026)

Status: **researched, not built, nothing enabled.** No unofficial automation (scraping, logging in as you, third-party bots) is used or proposed. No paid service is needed.

## What Meta officially supports
Meta's **Instagram API with Instagram Login (Messaging API)** lets an app owned by a business receive messages sent to its own Business or Creator Instagram account through a **webhook** (the `messages` field), and reply through the same API. The permission is `instagram_business_manage_messages`. It is free to use.

Points from Meta's documentation (check the pages again before building; Meta revises them often):
- An app that only serves accounts **you own or manage** works at *Standard Access* and, per Meta's App Review guide, does not need to go through App Review. Serving other businesses needs Advanced Access, App Review and Business Verification. That does not apply to us.
- The app must be set up in Meta's developer dashboard (a free developer app), with a webhook URL, a verify token, and a subscription to the `messages` field. Webhook calls must be verified with Meta's signature.
- Apps using the messaging APIs must offer a route to a human. Replies can only be sent inside Meta's messaging window after the person messages first (24 hours), which suits a "reply when someone enters" flow.
- Meta Business Suite's own "automated responses" do not trigger on a chosen keyword, which matches what you found.

## What we could build on the existing system (not built)
1. `POST /api/instagram/webhook` on the existing Vercel project (free), verifying Meta's signature.
2. When a message contains the word COMMUNITY, extract the email address (the same `parseDm` used on the phone screen) and the sender's Instagram username from the webhook payload.
3. Create the entry as **Pending** through the same Community Draw code (`entry_add`): duplicate and community checks run as usual. **Nothing is confirmed automatically**: you still tick the WhatsApp box.
4. Optionally (your decision, later) send the saved "Need the Channel follow" reply automatically. Off by default.
5. A Today card: "3 new entries from Instagram".

## What it needs from you (all free)
- Your Instagram account must be a Business or Creator account (it appears to be).
- You create a Meta developer app and add the Instagram product (needs your Meta login; I cannot do this for you), then give the app the webhook URL and a verify token I generate. Secrets go in Vercel environment variables, never in code.
- Test with your own account first (no review needed for accounts you manage).

## Risks and limits
- Meta can change permissions or review rules; the integration could break without notice.
- It only captures messages in the main inbox or requests that Meta delivers to the webhook; people who send the word to a different account are missed.
- Storing DM content: we would keep only the username, the email and a timestamp, never the whole conversation.

## Recommendation
Not worth building yet. At today's volume the phone screen (paste, check, tick, copy reply) takes a few taps per entry. If entries reach a few dozen a day, build steps 1 to 3 (no auto-reply) after you create the Meta developer app.

Sources: Meta, "App Review for Instagram API" (developers.facebook.com/docs/instagram-platform/app-review); "Instagram Messaging API" (developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api); "Instagram Messaging: apps for your own business" (developers.facebook.com/documentation/business-messaging/instagram-messaging/app-review/apps-for-your-own-business).
