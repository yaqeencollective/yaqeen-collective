# Infrastructure cost assessment (8 Dec 2026)

Cost principle: `docs/COST_PRINCIPLE.md`. Machine-readable register: `data/services.json` (shown in the Agents screen). List prices read through search results of each provider's pages on 8 Dec 2026; **re-read the provider page before any purchase.** USD converted at the conservative rate in `src/lib/ai/pricing.ts`. Excluded by your instruction: Google Workspace, domain, Stripe transaction fees, stock, delivery, packaging, personal subscriptions.

## The bottom line
| | Monthly |
|---|---|
| Running today (Vercel Hobby, Supabase Free, Resend Free, GitHub Free, no AI spend) | **£0** |
| **Minimum commercially compliant at launch** | **Vercel Pro $20, about £17** (about £20 if UK VAT is added to the invoice and cannot be recovered: unconfirmed, check the first invoice) |
| Typical AI on top | **under £1** with Haiku 5.5 (4 weekly content packs cost a few pence each; see `docs/AI_PROVIDERS.md`) |
| **Core total** | **about £18 to £21**, inside your £20 to £25 target |
| Hard ceiling on AI | £8 a month, £1 a day (maximums, not targets); the one-off $5 credit is the real limit because auto top-up is off |

## Service by service
| Service | Essential? | Free allowance | Fixed | Usage-based / overage | Commercial limits | Cheaper or existing alternative | Upgrade trigger | Value |
|---|---|---|---|---|---|---|---|---|
| **Vercel** | At launch | Hobby free, **non-commercial only** | Pro $20 | Beyond the $20 included credit, billed on demand | Commercial use requires Pro | Railway, Render (`docs/HOSTING.md`) | First real order | Verified-working platform |
| **Supabase** | Yes | Free: 500 MB DB per project, 1 GB storage, pg_cron and pg_net available | $0 (Pro $25) | None on Free | Paused after 1 week of inactivity (a daily scheduler call prevents it); **no automatic backups on Free** | none needed | Need daily backups or point-in-time recovery, or outgrow 500 MB | Orders, stock, reviews, finance, agent ledger |
| **Resend** | Yes | 3,000 emails a month, 100 a day | $0 (Pro $20 for 50,000) | Overage on Pro (rate unconfirmed) | Domain must stay verified | none | More than about 100 order emails a day | Order and review emails |
| **GitHub** | Yes | Private repo, Actions minutes included | $0 | none expected | none | none | none | Code and checkpoints |
| **Anthropic API** | Optional | None (no free credits) | $0 | Haiku 5.5 $0.10 in / $0.50 out per million tokens; Sonnet 5.5 $2 / $10 (disabled) | Commercial terms: no training on API content, 30-day standard retention | Deterministic code; your ChatGPT/Claude subscriptions do not include API credits and are not an unattended automation route | Content proves commercial value | Content, outreach, research only |
| **Scheduler** | Yes, for agents | pg_cron and pg_net free on Supabase | $0 | none | Needs the production URL and a secret | Vercel Cron (included in Pro; Hobby is daily only), GitHub Actions | none | Agents run with laptops closed |
| Instagram, TikTok integration | No | APIs free but need app review or audit | $0 | none | Platform approval | Founder posts approved drafts by hand | Content proves worth | Saves minutes per post |
| Google Search Console | SEO | Free | $0 | none | none | none | none | Indexing |
| Google Merchant Center | Optional | Free listings | $0 | Ads separate, not planned | Feed prepared, not submitted | none | Paid ads only if profitable | Free listings |
| Independent reviews | Yes | Built in | $0 | Resend emails | Own system, 29 published | Paid review platforms avoided | none | Trust at no cost |
| Image and video generation | No | none | **£0, disabled** | n/a | Rights unverified | Genuine photos, footage, templates (`docs/CONTENT_PRODUCTION.md`) | Only with evidence | Not needed |
| Media storage | Yes | 1 GB Supabase Free; photos live in the repo | $0 | none | Raw video masters stay off-platform | none | none | Product imagery |
| Web research (paid search) | No | none | **£0, disabled** | $10 per 1,000 searches | n/a | Your existing ChatGPT founder briefing, free official pages | Separate approval | Not needed |
| Supplier intelligence, B2B prospecting | No | none | £0 | tokens only | n/a | Public directories, founder outreach | Wholesale becomes a priority | Part 3 |
| Customer retention email | No | within Resend free | £0 | none | Consent-gated list | Paid email platforms avoided | Volume beyond free daily limit | Part 2 |

## Optional spend that can be deferred
Vercel Pro until the first real order; Supabase Pro until backups or capacity demand it (the free backup procedure in `docs/BACKUP.md` covers recovery); all media generation; paid search; any social scheduler; any paid CRM or review platform; Resend Pro.

## Not verified
UK VAT on US invoices; Resend Pro overage; exact Supabase Free limits (sources vary); Hetzner prices (sources disagree); Railway real monthly bill for this app; Anthropic Zero Data Retention eligibility for a small account.
