# Codebase index (generated, do not edit)
fingerprint: 1bf5596ace054be2   files: 917   extraction: regex, not a parser
regenerate: npm run index    check: npm run index:check
Use: grep -n "<name>" docs/INDEX.md, then read only the lines you need. Never load this file whole.

## Routes
/                                            layout.tsx   src/app/layout.tsx
/                                            page.tsx     src/app/page.tsx
/admin                                       layout.tsx   src/app/admin/layout.tsx
/admin                                       page.tsx     src/app/admin/page.tsx
/admin/acquisition                           page.tsx     src/app/admin/acquisition/page.tsx
/admin/agents                                page.tsx     src/app/admin/agents/page.tsx
/admin/audience                              page.tsx     src/app/admin/audience/page.tsx
/admin/community                             page.tsx     src/app/admin/community/page.tsx
/admin/content-library                       page.tsx     src/app/admin/content-library/page.tsx
/admin/emails                                page.tsx     src/app/admin/emails/page.tsx
/admin/finance                               page.tsx     src/app/admin/finance/page.tsx
/admin/growth                                page.tsx     src/app/admin/growth/page.tsx
/admin/insights                              page.tsx     src/app/admin/insights/page.tsx
/admin/inventory                             page.tsx     src/app/admin/inventory/page.tsx
/admin/launch                                page.tsx     src/app/admin/launch/page.tsx
/admin/manifest.webmanifest                  route.ts     src/app/admin/manifest.webmanifest/route.ts
/admin/media                                 page.tsx     src/app/admin/media/page.tsx
/admin/orders                                page.tsx     src/app/admin/orders/page.tsx
/admin/outreach                              page.tsx     src/app/admin/outreach/page.tsx
/admin/people                                page.tsx     src/app/admin/people/page.tsx
/admin/products                              page.tsx     src/app/admin/products/page.tsx
/admin/readiness                             page.tsx     src/app/admin/readiness/page.tsx
/admin/settings                              page.tsx     src/app/admin/settings/page.tsx
/admin/vat                                   page.tsx     src/app/admin/vat/page.tsx
/admin/winter-drop                           page.tsx     src/app/admin/winter-drop/page.tsx
/api/admin-auth/code                         route.ts   POST  src/app/api/admin-auth/code/route.ts
/api/admin/acquisition                       route.ts   GET POST  src/app/api/admin/acquisition/route.ts
/api/admin/acquisition/carousel              route.ts   GET POST  src/app/api/admin/acquisition/carousel/route.ts
/api/admin/acquisition/insights              route.ts   GET POST  src/app/api/admin/acquisition/insights/route.ts
/api/admin/affiliates                        route.ts   GET POST  src/app/api/admin/affiliates/route.ts
/api/admin/agents                            route.ts   GET POST  src/app/api/admin/agents/route.ts
/api/admin/attribution                       route.ts   GET  src/app/api/admin/attribution/route.ts
/api/admin/audience                          route.ts   GET  src/app/api/admin/audience/route.ts
/api/admin/catalogue                         route.ts   GET PATCH  src/app/api/admin/catalogue/route.ts
/api/admin/commercial                        route.ts   GET  src/app/api/admin/commercial/route.ts
/api/admin/community                         route.ts   GET PUT POST  src/app/api/admin/community/route.ts
/api/admin/community/qr                      route.ts   GET  src/app/api/admin/community/qr/route.ts
/api/admin/content                           route.ts   GET POST  src/app/api/admin/content/route.ts
/api/admin/content-library                   route.ts   GET POST PATCH  src/app/api/admin/content-library/route.ts
/api/admin/costs                             route.ts   GET POST  src/app/api/admin/costs/route.ts
/api/admin/emails                            route.ts   GET PUT POST  src/app/api/admin/emails/route.ts
/api/admin/expenses                          route.ts   GET POST PUT  src/app/api/admin/expenses/route.ts
/api/admin/finance                           route.ts   GET PUT  src/app/api/admin/finance/route.ts
/api/admin/gifts                             route.ts   PUT  src/app/api/admin/gifts/route.ts
/api/admin/growth                            route.ts   GET POST  src/app/api/admin/growth/route.ts
/api/admin/growth-hub                        route.ts   GET POST  src/app/api/admin/growth-hub/route.ts
/api/admin/insights                          route.ts   GET POST  src/app/api/admin/insights/route.ts
/api/admin/inventory                         route.ts   GET POST  src/app/api/admin/inventory/route.ts
/api/admin/launch                            route.ts   GET PUT  src/app/api/admin/launch/route.ts
/api/admin/media                             route.ts   GET POST PATCH DELETE  src/app/api/admin/media/route.ts
/api/admin/orders                            route.ts   GET PATCH  src/app/api/admin/orders/route.ts
/api/admin/outreach                          route.ts   GET POST  src/app/api/admin/outreach/route.ts
/api/admin/outreach/gmail                    route.ts   GET POST  src/app/api/admin/outreach/gmail/route.ts
/api/admin/overview                          route.ts   GET  src/app/api/admin/overview/route.ts
/api/admin/people                            route.ts   GET PATCH  src/app/api/admin/people/route.ts
/api/admin/products                          route.ts   PATCH  src/app/api/admin/products/route.ts
/api/admin/promotions                        route.ts   POST  src/app/api/admin/promotions/route.ts
/api/admin/readiness                         route.ts   GET POST PUT  src/app/api/admin/readiness/route.ts
/api/admin/settings                          route.ts   GET PUT  src/app/api/admin/settings/route.ts
/api/admin/vat                               route.ts   GET PUT POST DELETE  src/app/api/admin/vat/route.ts
/api/admin/waitlist                          route.ts   GET PATCH  src/app/api/admin/waitlist/route.ts
/api/admin/winter-drop                       route.ts   GET POST PUT  src/app/api/admin/winter-drop/route.ts
/api/checkout                                route.ts   POST  src/app/api/checkout/route.ts
/api/community/preferences                   route.ts   POST  src/app/api/community/preferences/route.ts
/api/contact                                 route.ts   POST  src/app/api/contact/route.ts
/api/cron/agents                             route.ts   GET  src/app/api/cron/agents/route.ts
/api/enquiry                                 route.ts   POST  src/app/api/enquiry/route.ts
/api/events                                  route.ts   POST  src/app/api/events/route.ts
/api/gift/claim                              route.ts   POST  src/app/api/gift/claim/route.ts
/api/giveaway/[key]/enter                    route.ts   POST  src/app/api/giveaway/[key]/enter/route.ts
/api/health                                  route.ts     src/app/api/health/route.ts
/api/interest                                route.ts   POST  src/app/api/interest/route.ts
/api/outreach/engage                         route.ts   POST  src/app/api/outreach/engage/route.ts
/api/outreach/gmail/callback                 route.ts   GET  src/app/api/outreach/gmail/callback/route.ts
/api/outreach/lead                           route.ts   POST  src/app/api/outreach/lead/route.ts
/api/shipping/quote                          route.ts   POST  src/app/api/shipping/quote/route.ts
/api/stripe/webhook                          route.ts   POST  src/app/api/stripe/webhook/route.ts
/api/subscribe                               route.ts   POST  src/app/api/subscribe/route.ts
/api/waitlist                                route.ts   POST  src/app/api/waitlist/route.ts
/api/winter-drop                             route.ts   POST  src/app/api/winter-drop/route.ts
/api/winter-drop/intent                      route.ts   POST  src/app/api/winter-drop/intent/route.ts
/api/winter-drop/unsubscribe                 route.ts   POST  src/app/api/winter-drop/unsubscribe/route.ts
/api/winter-drop/variant                     route.ts   GET  src/app/api/winter-drop/variant/route.ts
/cart                                        page.tsx     src/app/cart/page.tsx
/checkout/success                            page.tsx     src/app/checkout/success/page.tsx
/collections/[handle]                        page.tsx     src/app/collections/[handle]/page.tsx
/community                                   page.tsx     src/app/community/page.tsx
/community/confirm/[token]                   page.tsx     src/app/community/confirm/[token]/page.tsx
/community/preferences/[token]               page.tsx     src/app/community/preferences/[token]/page.tsx
/enquiries                                   page.tsx     src/app/enquiries/page.tsx
/feeds/google.xml                            route.ts   GET  src/app/feeds/google.xml/route.ts
/gift/[token]                                page.tsx     src/app/gift/[token]/page.tsx
/gifts                                       page.tsx     src/app/gifts/page.tsx
/gifts/build                                 page.tsx     src/app/gifts/build/page.tsx
/giveaway/[key]                              page.tsx     src/app/giveaway/[key]/page.tsx
/go/whatsapp/[kind]                          route.ts   GET  src/app/go/whatsapp/[kind]/route.ts
/links                                       page.tsx     src/app/links/page.tsx
/newsletter                                  page.tsx     src/app/newsletter/page.tsx
/o/[token]                                   page.tsx     src/app/o/[token]/page.tsx
/pages/[slug]                                page.tsx     src/app/pages/[slug]/page.tsx
/partnerships                                page.tsx     src/app/partnerships/page.tsx
/products/[handle]                           page.tsx     src/app/products/[handle]/page.tsx
/r/[code]                                    page.tsx     src/app/r/[code]/page.tsx
/ramadan                                     page.tsx     src/app/ramadan/page.tsx
/reviews                                     page.tsx     src/app/reviews/page.tsx
/search                                      page.tsx     src/app/search/page.tsx
/shop                                        page.tsx     src/app/shop/page.tsx
/whatsapp                                    page.tsx     src/app/whatsapp/page.tsx
/winter                                      page.tsx     src/app/winter/page.tsx
/winter-drop                                 page.tsx     src/app/winter-drop/page.tsx
/winter-drop/claim/[token]                   page.tsx     src/app/winter-drop/claim/[token]/page.tsx
/winter-drop/unsubscribe/[token]             page.tsx     src/app/winter-drop/unsubscribe/[token]/page.tsx

## Exports (names only, regex-extracted; shared folders first)
src/lib/
  admin-auth.ts                      AdminResult, requireAdmin
  admin-commerce.ts                  UUID, parseOrderAction, ADJUST_REASONS, parseInventoryOp, parseProductEdit, IMAGE_ROLES, parseMediaPatch, UPLOAD_TYPES, UPLOAD_MAX_BYTES, DIRECT_UPLOAD_MAX_BYTES, parseMediaSign, parseMediaFinalize, sniffImage, parseSettings, parseStatusPatch
  admin-redirect.ts                  ADMIN_HOME, magicLinkTarget, forwardToAdmin
  admin-route.ts                     AdminDb, withAdmin, audit, bad
  admin-validate.ts                  Parsed, parseLaunchItem, parseLaunchSettings, parseProductPatch, parseGiftBox, parseGiftSettings, parseGiftPreset
  affiliate-terms.ts                 Model, Terms, DEFAULT_TERMS, OrderFacts, commissionOn, partnerStatement, orderFacts
  analytics.ts                       EVENT_NAMES, EventName, Attribution, AnalyticsEvent, TAG, cleanTag, attributionFrom, cleanAttribution, consentGranted, parseEvent, funnel
  attribution.ts                     META_KEYS, attributionMetadata, attributionFromMetadata, TouchLike, channelName, EventRow, OrderRow, TouchRow, ChannelRow, attributionReport
  availability.ts                    AvailabilityState, Availability, DEFAULT_LOW_STOCK, UNAVAILABLE_LABEL, STATE_LABEL, availabilityOf, variantAvailability, productAvailability, isUpcoming, isUpcomingProduct
  brand-voice.ts                     BRAND_VOICE
  campaign-config.ts                 loadCampaign
  campaign-emails.ts                 TemplateKind, MARKETING, SERVICE_LIST, Offer, Ctx, renderEmail, SUPPORT_EMAIL, absolute
  campaign.ts                        STATES, State, STATE_LABEL, Campaign, CONSENT, PRIVACY, campaignKeys, getCampaign, dedupeKeyFor, DISCOUNT_CODE_RE, newDiscountCode, normaliseDiscountCode, DISCOUNT_DEFAULT_PENCE, registrantDiscount, DISCOUNT_MESSAGES, campaignVisible, acceptsRegistration, redemptionOpen, countdownFor, Registration, RegResult, feetInchesToCm, parseUtm, addMonths, validateRegistration, hashToken, newToken, TOKEN_RE, EntryForRedeem, RedeemReason, Redeem, canRedeem, Intent, Row, heightBand, forecast, supplierPlan, cell, planningCsv, entriesCsv, OPT_OUT, inviteDraft, earlyAccessLineOk, REDEEM_MESSAGES, allocationLeft, CampaignSettings, parseCampaignSettings, applySettings, discountStats
  card.ts                            CardProduct, priceLabel, quickItem, optionSummary, toCard, SortKey, SORTS, sortCards
  checkout-branding.ts               CHECKOUT_BRAND, CheckoutBranding, publicHttpsUrl, checkoutBranding
  colours.ts                         colourHex
  community-config.ts                loadCommunityConfig
  community.ts                       COMMUNITY_CONSENT, TOPICS, TopicKey, INTERESTS, DEFAULT_TOPICS, cleanInterests, cleanTopics, cleanName, cleanText, WHATSAPP_CHANNEL_RE, WHATSAPP_GROUP_RE, CommunityConfig, parseCommunityConfig, newEntryReference, GiveawayLite, approvalBlockers, giveawayIsOpen, drawWinner
  contact.ts                         CONTACT_TOPICS, ContactMessage, ContactResult, parseContact
  content-library.ts                 ASSET_KINDS, AssetKind, VIDEO_KINDS, PHOTO_KINDS, RIGHTS, Rights, CLEARED, STATUSES, MAX_BYTES, EXT, KIND_LABEL, RIGHTS_LABEL, UUID, Orientation, orientationOf, sniffMedia, isVideoMime, kindMatchesMime, StartRow, parseStart, FinishRow, parseFinish, PatchRow, parsePatch, LibraryAsset, AssetRow, RightsFields, USES, Use, USE_LABEL, usable, clearedUses, assetCode, toLibrary, libraryLine, libraryCoverage
  content-queue.ts                   Platform, Status, Item, platformLabel, buildManifest, StatusRow, View, ukDate, ukHour, withStatus, dailyBriefing
  customer-referral.ts               ReferralConfig, DEFAULT_REFERRAL, parseReferralConfig, referralsLive, newReferralCode, isReferralCode, personKey, QualifyInput, qualifyReferral, friendCodeFromSession
  daily-briefing.ts                  sendDailyBriefing
  db-ready.ts                        dbReady
  email-overrides-load.ts            loadOverride
  email-overrides.ts                 Override, EDITABLE, cleanOverride, KIND_LABEL
  ... 72 more file(s) not listed (budget)
src/lib/acquisition/
  affiliate.ts                       Terms, CreatorFacts, OrderFacts, canonicalEmail, goodsPence, commissionOf, Eligibility, eligibility, EntryState, reconcile, summarise, Fee, EconomicsInput, Economics, contribution, Verdict, projectAgreement, validDiscountCode, referralLink
  content.ts                         STAGES, Stage, STAGE_LABEL, PILLARS, Pillar, PILLAR_LABEL, DEFAULT_WEIGHTS, PublishState, Item, normaliseWeights, allocatePillars, Verdict, approvalBlockers, canMove, batchEligible, claimFlags, EDITABLE, ContentOp, cleanFields, parseContentOp, PLATFORM_LIMITS, PlatformVersion, platformVersions, exportManifest, eligibleForExport
  creator-store.ts                   saveProspect
  creators.ts                        CREATOR_STAGES, CreatorStage, STAGE_LABEL, KINDS, CHANNELS, PLATFORMS, legacyStatus, CreatorFacts, canAdvance, Source, Prospect, dedupeKey, validateProspect, needsRefresh, newAffiliateCode, OUTREACH_MODELS, OutreachDraft, checkOutreach, CreatorOp, parseCreatorOp
  discovery.ts                       USER_AGENT, Page, PageResult, htmlToText, extractLinks, normalise, robotsAllows, checkFetchable, fetchPublicPage, CANDIDATES_SCHEMA, PROSPECTS_SCHEMA, DISCOVERY_SYSTEM, Fetched, pageKey, inPage, Candidate, verifyCandidates, verifyProspect, dedupeKey
  gifting.ts                         Budget, GiftLine, Proposal, Economics, giftEconomics, approvalBlockers, isConditionalWording, committedPence
  ledger.ts                          Touch, CreatorRow, OrderRow, EntryRow, Plan, planSync, runSync
  loaders.ts                         loadMarketingProfit, loadPartnerInputs
  monitor.ts                         PartnerInput, Alert, PartnerRow, monitorPartners
  pack-items.ts                      DraftRow, nextMonday, packToDrafts
  performance.ts                     METRICS, MetricKey, SOURCES, Source, cleanMetrics, MetricRow, PerfItem, ItemPerf, summarisePerformance, Insight, insights
  profitability.ts                   CostLines, Earned, Profitability, marketingProfitability
  ramadan.ts                         RamadanTask, ramadanCalendar, ProductReadiness, Readiness, ramadanReadiness
  social.ts                          QueueItem, Connection, QueueEntry, publishingQueue, publishingRoutes
src/lib/agents/
  acquisition-agents.ts              Report, composeSocial, composePartners, composeRamadan, Compose, runRulesReport, RULES_COMPOSERS
  approvals.ts                       canonical, hashAction, Proposal, propose, Decision, approve, reject, requestRevision, edit, approveBatch
  commercial.ts                      Allocation, CalendarItem, CommercialInput, Commercial, daysUntil, buildCommercial
  content-pack.ts                    ContentStatus, CatalogueItem, SITE_ASSETS, contentStatusOf, CONTENT_PACK_SCHEMA, relaxed, CONTENT_PACK_SCHEMA_CHECK, CONTENT_PACK_SCHEMA_API, CONTENT_SYSTEM, catalogueLine, contentPackPrompt, Pack, checkEntry, Sanitised, MIN_ACCEPTED, sanitisePack
  controls.ts                        MAX_MONTHLY_PENCE, MAX_DAILY_PENCE, MAX_RUN_PENCE, AgentOp, parseAgentOp
  creative-brief.ts                  BRIEF_SCHEMA, BRIEF_SCHEMA_CHECK, BRIEF_SYSTEM, ConceptInput, briefPrompt, checkBrief
  creator-discovery.ts               runCreatorDiscovery
  data.ts                            gatherDigestInput
  digest.ts                          DigestInput, Digest, buildDigest
  proposal-view.ts                   View, CONCEPT_TYPES, productionEstimate, describeProposal, packText, briefText
  prospect-discovery.ts              ORG_SCHEMA, PROSPECT_SYSTEM, verifyDossier, runProspectDiscovery
  queue.ts                           Job, EnqueueInput, LEASE_MS, BACKOFF_BASE_MS, BACKOFF_MAX_MS, backoffMs, sanitizeError, enqueue, claimNext, complete, fail, recoverStale, BlockedError, Handler, ProcessResult, processQueue, ScheduleRow, slotKey, enqueueDue, missedRuns
  regenerate.ts                      SECTIONS, Section, RegenResult, regenerateSection
  registry.ts                        AgentTier, Need, AgentDef, AGENTS, AGENT_KEYS, agentDef, ENGINES, AUTONOMY_LABELS, AgentState, AgentFacts, SystemFacts, Readiness, deriveState
  rules-workflows.ts                 crmFollowups, composeFollowups, composeSupplierWatch, composeQuoteComparison, composeWaitlistDemand, composeSiteHealth, composeProfitSnapshot, composePurchasingPlan, composeFounderBriefing, composeSeoAudit, composeReviewSummary, composeRetentionPlan, composePartnerMonitor, composeRamadanReadiness, RULES_WORKFLOWS, runRulesWorkflow
  runner.ts                          AGENT_ENGINES, RunDeps, RunResult, runAgent, runDue
  schedule.ts                        Schedule, parseSchedule, formatSchedule, describeSchedule, lastSlot, isDue, weekKey
  workflows.ts                       loadContentCatalogue, loadContentLibrary, runContentPlan, buildHandlers, KNOWN_WORKFLOWS
src/lib/ai/
  generate.ts                        GenerateRequest, Usage, GenerateResult, GenerateFailure, ProviderRequest, ProviderReply, ProviderCall, GenerateDeps, toApiSchema, anthropicCall, providerKey, providerStatus, buildPrompts, generate, maxCostPence, MODEL_AGENT_KEYS
  pricing.ts                         ModelPrice, PRICES, USD_TO_GBP, CHARS_PER_TOKEN, priceOf, defaultModelForTier, estimateTokens, costPence, reserveFor
  schema.ts                          Schema, validate, parseJsonReply
  untrusted.ts                       UNTRUSTED_PREAMBLE, wrapUntrusted
  value.ts                           ServiceCost, ValueInput, Verdict, AgentValue, NOT_MEASURED, agentValues, serviceFloor
src/lib/carousel/
  deck.ts                            deckFromItem, itemLinesFromDeck
  render.ts                          ImageResolver, fileImage, catalogueResolver, slideElement, renderSlidePng, zipStore
  spec.ts                            SIZES, SizeKey, TEMPLATES, Template, TEMPLATE_LABEL, Slide, Deck, isSafeImage, validateDeck
src/lib/commerce/
  checkout.ts                        MAX_LINES, MAX_QTY, CheckoutRequestItem, CheckoutLine, ResolvedBundle, CheckoutResult, buildCheckoutLines
  index.ts                           getProducts, getProduct, getCollections, getPublicCollectionHandles, getCollection, formatMoney
  public.ts                          lowOf, publicProduct
  types.ts                           Money, ImageRole, ProductImage, ProductVariant, Lifecycle, GiftCategory, Product, Collection, CommerceProvider
src/lib/commerce/adapters/
  local.ts                           mapProduct, makeLocalProvider, handleMap, localProvider
  supabase.ts                        storageUrl, mapSupabaseProduct, mapSupabaseCollection, supabaseProvider
src/lib/content/
  index.ts                           mergeContentRows, getContent, getMedia, getConfig
  sections.ts                        SECTION_TYPES, normalizeSections
  slots.ts                           MediaSlot, MEDIA_SLOTS, CONFIG_KEYS
  types.ts                           MediaKind, Focal, MediaAsset, Cta, HeroSection, StatementSection, FeatureSection, ProductsSection, CollectionsSection, BrandSection, OccasionsSection, ReviewsSection, TrustSection, CommunitySection, WinterSection, ValuesSection, ClosingSection, Section, SectionType, Announcement, NavLink, NavConfig, NewsletterConfig, SiteConfig, SiteContent
src/lib/crm/
  events.ts                          CustomerEvent, EventType, Consent, SEGMENTS, CrmProvider, noopProvider, mayRecord
src/lib/finance/
  costs.ts                           CostRow, UnitCost, landedPence, fulfilmentPence, costOn, unitEconomics, parseCost, costToRow, costFromRow
  data.ts                            launchFromRow, channelOf, FinanceData, loadFinance
  expenses.ts                        CATEGORIES, Category, categoryLabel, Frequency, Expense, isDay, addMonthsClamped, monthlyEquivalent, occurrences, cashSpent, nextRenewal, LedgerSummary, summarise, poundsToPence, parseExpense, expensesCsv, toRow, fromRow
  planning.ts                        Scenario, PlanConfig, DEFAULT_PLAN, project, normalisePlan
  profit.ts                          Line, FinOrder, isCountable, Assumptions, DEFAULT_ASSUMPTIONS, Inputs, analyse, CatalogueVariant, inventoryAndPricing
src/lib/gifts/
  bag.ts                             BagBundle, bundleKey, splitBag
  config.ts                          normalizeGiftConfig, giftConfig
  engine.ts                          MAX_BUNDLE_LINES, ResolvedLine, Evaluation, cleanMessage, discountPercent, pieceLabel, evaluateSelection, bundleDemand, mergeDemand, Shortfall, stockShortfalls, colourOf, presetToSelection, smallestFittingBox
  load.ts                            configFromRows, loadGiftConfig, cachedGiftConfig
  slim.ts                            slimProduct
  types.ts                           GiftBox, CategoryRule, BundleTier, PresetItem, GiftPreset, GiftConfig, SelectionItem, Selection
src/lib/outreach/
  ai-draft.ts                        DossierEvidence, Dossier, DRAFT_SCHEMA, DRAFT_SYSTEM, DRAFT_SYSTEM_SUPPLIER, buildPrompt, Checked, checkModelDraft
  ai-run.ts                          ModelDraft, runModelDraft
  crm.ts                             isTestOrg, Segment, Evidence, qualify, FRAMEWORKS, Framework, FRAMEWORK_LABEL, DraftInput, composeDraft, Inbound, classifyInbound, Quote, landedUnitPence, compareQuotes, PurchaseCheck, recommendPurchase, STAGES, Opp, pipeline, costPer, laneOf
  draft-release.ts                   ReleaseDraft, ReleaseApproval, Release, checkGmailDraftRelease
  gate.ts                            AddressStatus, Lane, Draft, Ctx, MAX_WORDS, BANNED, Result, gate, Event, ThreadState, Thread, FOLLOWUP, applyEvent, daysBetween, nextFollowUp, shouldSuppress
  gmail.ts                           MAILBOX, SCOPES, isAllowedGmailCall, authUrl, seal, unseal, refreshAccessToken, GmailMessage, parseMessage, googleFailure, listRecent, createDraft, exchangeCode, profileEmail
  landing-copy.ts                    LandingCopy, LANDING_COPY
  landing.ts                         KINDS, LinkKind, KIND_LABEL, Link, linkState, Address, LeadInput, parseLead, parseLinkCreate
  ops.ts                             Op, parseOp
  propose.ts                         bodyHash, submitDraft
  sync.ts                            KnownContact, Planned, planSync, effectOf, contactQueries
src/lib/supabase/
  client.ts                          createClient
  server.ts                          createServerClient
src/components/
  accordion.tsx                      Accordion
  analytics.tsx                      consentedAttribution, track, Analytics
  auth-forward.tsx                   AuthForward
  bag-drawer.tsx                     BagDrawer
  bag-line.tsx                       BagLine
  bag-summary.tsx                    DeliveryProgress
  checkout-action.tsx                CheckoutAction
  collection-tiles.tsx               CollectionRow, TileVariant, CollectionTiles
  collection-view.tsx                CollectionView
  community-block.tsx                CommunityBlock
  community-join.tsx                 CommunityJoin
  community-ui.tsx                   IVORY, Icon, IMG, Triptych, ConceptNote, Tile
  contact-form.tsx                   ContactForm
  copy-code.tsx                      CopyCode
  destination-picker.tsx             PickedDelivery, DestinationPicker
  enquiry-form.tsx                   EnquiryForm
  gift-builder.tsx                   BuilderPreset, BuilderInitial, GiftBuilder
  gift-claim-form.tsx                GiftChoice, GiftClaimForm
  giveaway-form.tsx                  GiveawayForm
  hide-on.tsx                        HideOn
  interest-form.tsx                  InterestForm
  landing.tsx                        Landing
  logo.tsx                           Logo, Mark, BrandLockup
  look-section.tsx                   LookSection
  nav.tsx                            Nav
  newsletter-form.tsx                NewsletterForm
  newsletter-prompt.tsx              NewsletterPrompt
  optional-photo.tsx                 OptionalPhoto, HeroGround
  outreach-lead-form.tsx             LinkBeacon, OutreachLeadForm
  preferences-form.tsx               PreferencesForm
  product-card.tsx                   ProductCard, CardGrid, ProductGrid, ProductRail, priceLabel, quickItem
  product-gallery.tsx                ProductGallery
  purchase-panel.tsx                 Colour, PurchasePanel
  quick-add.tsx                      QuickAdd
  rail.tsx                           Rail
  referral-capture.tsx               ReferralCapture
  scroll-list.tsx                    ScrollList
  scroll-memory.tsx                  ScrollMemory
  search-overlay.tsx                 SearchOverlay
  shop-browser.tsx                   Group, ShopBrowser
  size-guide.tsx                     SizeGuide
  upcoming-panel.tsx                 UpcomingPanel
  waitlist-form.tsx                  WaitlistProduct, WaitlistGift, WaitlistForm
  winter-drop-experience.tsx         Offer, WinterDropExperience
  winter-drop-form.tsx               WinterDropForm
src/components/admin/
  acquisition-carousel.tsx           CarouselStudio
  acquisition-creators.tsx           CreatorRow, ContactRow, Creators
  acquisition-insights.tsx           Insights
  acquisition-money.tsx              Affiliates, Gifting
  acquisition.tsx                    Post, Item, AcquisitionApp
  admin-frame.tsx                    AdminScreen, useAdminGet, Async, Empty, dateShort, dateTime
  admin-gate.tsx                     AdminGate
  admin-nav.tsx                      AdminNav
  agents-value.tsx                   AgentValueRow, ServiceRow, ValueData, Value
  agents.tsx                         AgentsApp
  api.ts                             AdminEntry, AdminProduct, LaunchData, adminFetch
  audience.tsx                       AudienceScreen, AudienceApp
  community.tsx                      CommunityApp
  content-library.tsx                ContentLibraryScreen, ContentLibraryApp
  content-queue.tsx                  ContentQueue
  emails.tsx                         EmailsApp
  finance.tsx                        FinanceScreen, FinanceApp
  growth-hub.tsx                     GrowthHubApp
  growth.tsx                         GrowthApp, GrowthScreen
  insights.tsx                       InsightsApp
  intl-shipping.tsx                  IntlShippingForm
  inventory.tsx                      InventoryScreen, InventoryApp
  launch-app.tsx                     LaunchApp
  launch-availability.tsx            Availability
  launch-gifts.tsx                   Gifting
  launch-purchasing.tsx              Purchasing
  media.tsx                          MediaScreen, MediaApp
  orders.tsx                         OrdersScreen, OrdersApp
  outreach.tsx                       OutreachScreen, OutreachApp
  overview.tsx                       OverviewScreen, OverviewApp
  people.tsx                         PeopleScreen, PeopleApp
  products.tsx                       ProductsScreen, ProductsApp
  pwa-register.tsx                   PwaRegister
  readiness.tsx                      ReadinessScreen, ReadinessApp
  settings.tsx                       SettingsScreen, SettingsApp
  stock-count.tsx                    StockCount
  ui.tsx                             money, pounds, toPence, toInt, field, Field, Stat, Table, Td, Save
  vat.tsx                            VatScreen, VatApp
  winter-drop.tsx                    WinterDropScreen, WinterDropApp
  winter-guide-admin.tsx             SizeGuideEditor, PurchasingPlanPanel
src/components/reviews/
  rating-summary.tsx                 RatingSummary
  review-list.tsx                    ReviewList, ReviewListFromUrl
  stars.tsx                          Stars
src/components/sections/
  index.tsx                          SectionView
src/components/ui/
  button.ts                          btn
  hero-video.tsx                     HeroVideo
  icons.tsx                          IconBag, IconSearch, IconMenu, IconClose, IconPlus, IconMinus, IconCheck, IconArrow, IconChevron, IconPlay, IconPause, IconStar, IconInstagram, IconTikTok, IconYouTube
  magnet.tsx                         Magnet
  media.tsx                          Media
  nb.tsx                             Nb
  pan.tsx                            Pan
  placeholder.tsx                    Placeholder
  reveal.tsx                         Reveal
  skeleton.tsx                       GridSkeleton, ProductSkeleton
  slider.tsx                         useSlider
  smart-image.tsx                    SmartImage
  spinner.tsx                        Spinner, BusyLabel
  tick.tsx                           Tick
  words.tsx                          Words, ScrollWords
src/context/
  bag-context.tsx                    BagItem, BagAction, bagReducer, BagProvider, useBag
  site-flags.tsx                     SiteFlags, SiteFlagsProvider, useSiteFlags

## Data and config (key names only)
data/campaigns.json                note, campaigns, consent, privacy
data/catalogue.json                _meta, collections, products, drafts, sizeGuides
data/commercial.json               note, calendar, budget
data/content-winter.json           note, link, tags, disclosure, items
data/content.json                  _meta, media, config
data/gifts.json                    _note, purchasingEnabled, messageMax, boxes, categories, tiers, presets
data/legal.json                    _note, approved, entity, pages
data/media-manifest.json           files, _meta
data/redirects.json                _note, redirects
data/reviews.json                  [array of 0]
data/services.json                 readOn, note, services
data/site.json                     launch, social, brand, navigation, shipping, faq, policies, reviews
data/whatsapp-plan.json            generated, note, posts, cards, stories

## Migrations
001_initial_schema.sql                           Yaqeen Collective — initial Supabase schema
002_dashboard_foundation.sql                     Yaqeen Collective — migration 002: founder-dashboard foundation
003_growth_foundation.sql                        003 — growth foundation: newsletter, consent log, discounts/offers, customer events.
004_pipelines_and_campaigns.sql                  004 — separate pipelines: wholesale enquiries, private creator gifting, Ramadan interest, campaigns.
005_measurement_and_integrations.sql             005 — consent-aware measurement + integration plumbing (dedupe, retries, audit). Admin-only; written by server
006_image_roles.sql                              006: role-tagged product photography (front, back, detail, worn, flat, film) plus focal point and fit.
007_winter_gifting_launch.sql                    007 — Winter collection, Build Your Own Gift Box, waiting list, shared-SKU stock, Ramadan launch planning.
008_independent_commerce.sql                     008 — Independent commerce: order lifecycle, order items, customers, stock ledger, incoming stock, webhook ide
009_vat_monitoring.sql                           009 — VAT turnover monitoring and VAT in product costs.
010_function_search_path.sql                     010 — pin the search_path of every public function (Supabase security advisor: function_search_path_mutable).
011_collection_occasion.sql                      011 — collections.occasion: merchandising / gift groupings (Jumu'ah, Eid, Winter) are not product categories, 
012_private_stock.sql                            012: exact stock quantities are private.
013_private_exports.sql                          013: durable, private archive for business exports (Shopify history, customer and order data, analytics).
014_ai_operations_foundation.sql                 014 — AI operations foundation (Steps 24-25): agent registry, schedules, approval centre, activity log, AI spe
015_creators_and_content_plan.sql                015 — Creator partnerships and the content plan (Steps 26-27). Additive and re-runnable. Apply after 014.
016_reviews_system.sql                           016 — Independent reviews and customer trust (additive and re-runnable). Apply after 015.
017_finance_agents_jobs.sql                      017 — Finance records, agent controls, durable job queue, approval binding, attribution columns (Part 1, Steps
018_analytics_attribution.sql                    018: richer first-party analytics events (additive only).
019_content_library.sql                          019: content library. The founder's own genuine footage and photographs (vertical product video, lifestyle vid
020_private_is_admin.sql                         APPLIED to the live project on 9 Dec 2026 on the founder's approval and verified (docs/SECURITY_REVIEW.md). No
021_gift_invite_creator_link.sql                 NOT APPLIED to the live project (needs the founder's approval, like every migration). Additive and safe to run
022_acquisition_engine.sql                       022: customer acquisition engine (roadmap Steps 26-27, Part 2A). NOT APPLIED to the live project: needs the fo
023_content_rights.sql                           023: usage permissions on the content library (Part 2A). ADDITIVE ONLY: seven nullable columns on content_asse
024_sales_procurement_crm.sql                    024: Email, Sales and Procurement CRM (roadmap 1C.1). NOT APPLIED to any live project: needs the founder's app
025_crm_evidence_signal.sql                      025: record which buying signal each piece of evidence supports (roadmap 1C.3). Additive: one nullable column 
026_gmail_and_landing_links.sql                  026: Gmail connection (sealed tokens), OAuth state, personalised landing links and captured leads (roadmap 1C.
027_link_engagement.sql                          027: engagement events for personalised links, and database-level duplicate gift protection (roadmap 1B.2, 1B.
028_shipping_cost_tracking.sql                   028: actual postage cost per order, to compare with the estimate recorded at checkout (orders.items->'intl'->>
029_campaign_waitlists.sql                       029: campaign waitlists (the Winter Collection first; the same tables serve a later gift-box waitlist).
030_schedule_workflow.sql                        030: let a schedule name the workflow it runs (additive; NOT APPLIED until the founder approves).
031_waitlist_purchase_intent.sql                 031: optional purchase-intent answer on a waiting-list entry (additive, NOT APPLIED until the founder approves
032_preorder_capacity.sql                        032: pre-order capacity per variant (additive; NOT APPLIED; needs founder approval). Prepares paid pre-orders 
033_waitlist_events_search_path.sql              033: security hardening (Supabase advisor): pin the search_path of the append-only trigger function. Additive,
033_waitlist_events_search_path_rollback.sql     
034_registrant_discount_codes.sql                034: one personal, single-use £5 code per Winter Collection registrant (redeemable against the standard price 
034_registrant_discount_codes_rollback.sql       
035_community_giveaways.sql                      035: Yaqeen Community (member details and topic preferences), WhatsApp click log, and a reusable giveaway syst
035_community_giveaways_rollback.sql             
036_customer_referrals.sql                       036: customer referral infrastructure. Additive and re-runnable; admin-only tables (RLS on, no anon policy); n
036_customer_referrals_rollback.sql              Rollback for 036 (manual, founder-approved only; drops referral data).
037_partner_terms_payouts.sql                    037: configurable partner commission and payout tracking. Additive and re-runnable; admin-only; no DELETE.
037_partner_terms_payouts_rollback.sql           Rollback for 037 (manual, founder-approved only).
038_content_delivery_references.sql              038: content delivery status (what has actually been published) and the Creative Intelligence Library. Additiv
038_content_delivery_references_rollback.sql     Rollback for 038 (manual, founder-approved only).

## Tests
tests/acquisition-agents.test.ts             performance intelligence
tests/acquisition.test.ts                    pillar balance
tests/admin-commerce.test.ts                 every admin API route is behind withAdmin
tests/admin-redirect.test.ts                 founder sign-in redirect
tests/affiliate-terms.test.ts                affiliate terms
tests/agents.test.ts                         schedules
tests/ai.test.ts                             pricing
tests/bag.test.ts                            bag reducer
tests/campaign-emails.test.ts                campaign emails
tests/campaign.test.ts                       campaign configuration
tests/card.test.ts                           sortCards
tests/carousel.test.ts                       carousel specification
tests/catalogue-mode.test.ts                 catalogue-only mode
tests/catalogue.test.ts                      catalogue matches Shopify source
tests/checkout-international.test.ts         checkout abroad is priced on the server
tests/collections-launch.test.ts             range wording while future features are closed
tests/commerce-checkout.test.ts              checkout re-pricing (the browser never supplies prices)
tests/community.test.ts                      WhatsApp links
tests/content-library.test.ts                file checks
tests/content-pack.test.ts                   content status
tests/content-queue.test.ts                  content delivery queue
tests/creative-brief.test.ts                 creative briefs
tests/cron-route.test.ts                     scheduler endpoint security (unit, no database)
tests/customer-referral.test.ts              customer referrals
tests/data-collection-switch.test.ts         customer data collection switch
tests/db/stock.test.ts                       migrations
tests/discovery.test.ts                      reading public pages
tests/e2e-fixtures.test.ts
tests/e2e/a11y.cjs
tests/e2e/acquisition.cjs
tests/e2e/admin.cjs
tests/e2e/gesture.cjs
tests/e2e/hero.cjs
tests/e2e/intl.cjs
tests/e2e/journey.cjs
tests/e2e/landing.cjs
tests/e2e/layout.cjs
tests/e2e/lib.cjs
tests/e2e/mock-supabase.cjs
tests/e2e/motion.cjs
tests/e2e/outreach.cjs
tests/e2e/record.cjs
tests/e2e/record17.cjs
tests/e2e/record19.cjs
tests/e2e/resilience.cjs
tests/e2e/run.cjs
tests/e2e/seo.cjs
tests/e2e/step17.cjs
tests/e2e/stress.cjs
tests/e2e/winter.cjs
tests/e2e/winterdrop.cjs
tests/email-overrides.test.ts                email overrides
tests/email-store.test.ts                    email versions
tests/env-check.test.ts                      environment audit
tests/finance.test.ts                        expense ledger
tests/gift-checkout.test.ts                  gift boxes at checkout (server authority)
tests/gmail-sync-resilience.test.ts          Google
tests/growth-admin.test.ts                   parseGrowthOp
tests/growth.test.ts                         incentive gate
tests/health.test.ts                         liveness probe
tests/insights.test.ts                       summarise
tests/intl-shipping.test.ts                  international shipping engine
tests/journey-worker.test.ts                 journey worker planning
tests/journeys.test.ts                       journeys
tests/launch.test.ts                         launch maths
tests/legal.test.ts                          legal pages: draft until approved
tests/migration-safety.test.ts               additive migrations
tests/newsletter.test.ts                     parseSubscribe
tests/orders-filter.test.ts                  test orders are excluded from commercial reporting
tests/outreach-ai.test.ts                    model draft checks
tests/outreach-crm.test.ts                   qualification
tests/outreach-draft-release.test.ts         Gmail draft release gate
tests/outreach-gate.test.ts                  pre-send gate
tests/outreach-gmail.test.ts                 gmail module
tests/outreach-landing-sync.test.ts          landing links
tests/outreach-test-fixtures.test.ts         TEST fixtures never count
tests/pack-items.test.ts                     nextMonday
tests/part2.test.ts                          Part 2 stress-test regressions (Step 16)
tests/payment-methods.test.ts                payment methods: the founder
tests/pg/acquisition-agents.test.ts
tests/pg/acquisition.test.ts                 content calendar rules
tests/pg/ai-generate.test.ts
tests/pg/ai-ops.test.ts
tests/pg/ai-queue.test.ts                    approvals bound to the exact action
tests/pg/ai-workflow.test.ts
tests/pg/campaign-waitlist.test.ts
tests/pg/concurrency.test.ts
tests/pg/content-library.test.ts
tests/pg/content-rights.test.ts
tests/pg/creator-discovery.test.ts
tests/pg/gift-creator-link.test.ts
tests/pg/pilot-fix.test.ts
tests/pg/preorder-capacity.test.ts
tests/pg/preorder-lifecycle.test.ts
tests/pg/prospect-discovery.test.ts
tests/pg/sales-crm.test.ts
tests/pg/security.test.ts
tests/pg/vat.test.ts
tests/pg/webhook.test.ts                     marketing attribution (one record per order, consent-gated, authoritative orders)
tests/preorder-email.test.ts                 pre-order confirmation email
tests/preorder-refund.test.ts                refund of a paid pre-order
tests/preorder.test.ts                       pre-order launch state
tests/private-products.test.ts               private products (launch.privateProducts)
tests/product-pipeline.test.ts               founder statuses
tests/promotions.test.ts                     promotion engine
tests/public-stock.test.ts                   exact stock is private
tests/readiness.test.ts                      readiness stages and gate
tests/referral-webhook.test.ts               creator credit in the payment webhook
tests/referral.test.ts                       referral codes
tests/reviews-system.test.ts                 rating maths
tests/rules-workflows.test.ts                rules workflows (no model, nothing sent)
tests/search.test.ts                         searchProducts
tests/sections.test.ts                       normalizeSections
tests/seed-safety.test.ts                    seed script cannot destroy live data
tests/segments.test.ts                       audience segments
tests/seo.test.ts                            titles and descriptions
tests/shemagh-names.test.ts                  premium shemagh names
tests/shopify-import.test.ts                 Shopify export parsers
tests/size-guide.test.ts                     size guide
tests/step14.test.ts                         motion tokens
tests/step17.test.ts                         step 17 interaction patterns
tests/step8.test.ts                          role-tagged media
tests/stock-count.test.ts                    status
tests/stripe-tax.test.ts                     Stripe Tax is off unless explicitly switched on
tests/supabase-adapter.test.ts               supabase row → Product mapping
tests/test-contact.test.ts                   test contacts
tests/value.test.ts                          value for money
tests/vat-monitor.test.ts                    dates
tests/waitlist-api.test.ts                   POST /api/waitlist
tests/winter-drop-routes.test.ts             POST /api/winter-drop (public registration)
tests/winter-gifts.test.ts                   availability states
tests/winter-inventory.test.ts               winter purchasing plan

## Scripts
scripts/backup-db.sh                     Independent, encrypted backup of the Supabase database (data and schema) for the Free plan, which ha
scripts/backup-private-exports.sh        Run on YOUR computer (not in Git, not in the cloud session). Downloads the Shopify media listed in
scripts/check-deployment.mjs             One command that checks a DEPLOYED copy of the site (a Railway trial, a preview, or production). It 
scripts/create-gift-invite.mjs           Create a private creator-gift invitation (owner-run; the link is shown ONCE, only its hash is stored
scripts/encode-hero.sh                   Turn one master video (4K recommended) into the renditions the homepage hero serves.
scripts/env-check.mjs                    Audits which environment variables are configured, without ever printing a value.
scripts/gen-index.mjs                    Generates docs/INDEX.md, a lookup table of routes, exports, data keys, migrations, tests, scripts an
scripts/health-check.mjs                 Business health check. One command, three layers, no paid services, no writes.
scripts/import-judgeme.mjs               Import genuine reviews from a Judge.me CSV export into data/reviews.json (verbatim text, first name 
scripts/migrate-shopify-media.mjs        Shopify media independence. Downloads every image the catalogue references from the Shopify CDN, byt
scripts/pg-test.sh                       Runs tests/pg (real parallel connections, RLS as the real roles) against a THROWAWAY local PostgreSQ
scripts/render-carousel.mjs              Programmatic carousel renderer (zero cost, no new dependency).
scripts/render-deck.mjs                  Renders a carousel deck (JSON) to PNG files and a ZIP. Local, free and offline: no model, no network
scripts/render-reel.sh                   Low-cost reel: genuine Yaqeen footage (the site's own hero loop) set in a 9:16 frame with Inter type
scripts/render-video.mjs                 Local 9:16 video assembly with ffmpeg: free, offline, no model, no upload.
scripts/restore-dev-toolkit.sh           Dev-toolkit restore + verify. Pinned, idempotent, cheap when everything is already in place.
scripts/seed-supabase.mjs                Loads the catalogue (data/catalogue.json, the verified Shopify snapshot) into Supabase.
scripts/shopify-import.mjs               Brings Shopify export files into Supabase. SAFE BY DEFAULT: dry run unless --apply; never deletes; n
scripts/verify-claude-split.py           Verify that every non-empty line of the pre-split CLAUDE.md (a git revision) still exists
scripts/verify-split.py                  Check that no non-empty line of FILE at git REV is lost after a split.

## Docs
AGENTS.md                                This is NOT the Next.js you know
CLAUDE.md                                CLAUDE.md — Yaqeen Collective Web Platform
DESIGN.md                                DESIGN.md — Yaqeen Collective design system
DIRECTION.md                             DIRECTION.md: Yaqeen creative direction
PRODUCT.md                               Product
PROGRESS.md                              PROGRESS.md: Yaqeen Collective (current state)
README.md                                Yaqeen Collective — website
docs/ACQUISITION_ENGINE.md               Customer acquisition engine (Part 2A, Steps 26 and 27)
docs/AGENT_ACTIVATION_SCHEDULE.md        Recommended activation schedule for the 15 agents (26 Dec 2026). Nothing is scheduled or switched on
docs/AGENT_AUDIT_2026-12-26.md           Operating audit: agents, integrations and workstreams (26 Dec 2026)
docs/AGENT_SCHEDULE.md                   Scheduling: what is verified and the proposed timetable (26 Dec 2026)
docs/AI_OPERATIONS.md                    AI-powered growth: foundations (Steps 24-25), 7 Dec 2026
docs/AI_PROVIDERS.md                     AI model provider: recommendation, costs and how to connect (nothing is connected or paid for yet)
docs/AI_WORKFORCE.md                     The Yaqeen AI workforce, organised by commercial outcome (27 Dec 2026)
docs/APPROVALS_REVIEW_2026-12-26.md      The 22 outstanding approvals: grouped, with a recommendation (26 Dec 2026)
docs/APPROVAL_BACKLOG_REVIEW.md          Approval backlog review (28 Dec 2026)
docs/ATTRIBUTION.md                      Marketing attribution: rules and limits
docs/BACKUP_WINDOWS.md                   Back up the database on Windows (about 15 minutes, once)
docs/BRAND_HERITAGE.md                   Yaqeen Refined Heritage: permanent creative direction (founder, 30 Dec 2026)
docs/BUDGET_300.md                       The founder's £300 product budget (revised 22 Dec 2026, founder allocation)
docs/BUSINESS_ADDRESS_OPTIONS.md         Business address for a UK sole trader selling online (not legal advice; confirm with the sources nam
docs/CINEMATIC_STORYBOARD.md             Cinematic storyboard, shot list and generation prompts
docs/COMMERCIAL_PLAN_RAMADAN_2027.md     Commercial plan to Ramadan 2027 (20 Dec 2026)
docs/CONTENT_CALENDAR_RAMADAN_2027.md    Ramadan 2027 content calendar, scripts and captions (26 Dec 2026)
docs/CONTENT_LIBRARY.md                  Content library: your genuine footage, reused by the Content agent
docs/CONTENT_PRODUCTION.md               Low-cost content production (evaluated 8 Dec 2026)
docs/COSTS.md                            Running costs
docs/COST_PRINCIPLE.md                   Cost principle: maximum value, minimum expenditure (permanent)
docs/CREATIVE_A_PROTOTYPE.md             Creative A: flagship hero prototype (isolated, 9 Dec 2026)
docs/CREATIVE_DIRECTIVE_35.md            YAQEEN — Master cinematic website, advanced interaction design & creative engineering directive
docs/CREATIVE_STUDIO.md                  AI Creative Studio: assessment and pipeline (26 Dec 2026)
docs/CREATIVE_VISION.md                  Creative vision and imagery exception
docs/CREATOR_RESEARCH.md                 Creator, partner and sponsorship research (11 Dec 2026)
docs/CRON_SETUP.md                       Scheduler setup: CRON_SECRET (about 3 minutes)
docs/DATABASE.md                         Database runbook (Supabase / PostgreSQL)
docs/DESIGN_RECOVERY.md                  Design recovery (9 Dec 2026)
docs/DEVICE_CHECKLIST.md                 Real-device verification checklist
docs/DJELLABA_MARKET_2026-12-26.md       Winter djellaba: competitor pricing and market snapshot (26 Dec 2026)
docs/DOMAIN_CUTOVER.md                   Domain migration readiness
docs/EMAIL_PROVIDERS.md                  Email marketing: provider comparison (read from official pricing pages, 26 Dec 2026)
docs/EMAIL_SETUP.md                      Email setup: Resend sending domain, Supabase sign-in mail, Google Workspace kept intact (6 Dec 2026)
docs/EMAIL_STYLE_GUIDE.md                Yaqeen permanent email and communication style guide (founder standard, 28 Dec 2026)
docs/EXECUTIVE_REPORT_2026-W52.md        Executive report, week of 21 Dec 2026 (first edition; hand-assembled from live data)
docs/FIRST_100_REGISTRATIONS.md          Getting the first 100 waiting-list registrations (26 Dec 2026)
docs/FOUNDER_APP.md                      Yaqeen Founder app (installable dashboard)
docs/FOUNDER_LAUNCH_CHECKLIST.md         Founder launch checklist, in the order to do it (rewritten 19 Dec 2026, second pass)
docs/FOUNDER_OS.md                       Yaqeen Founder OS: permanent specification (founder directive, 30 Dec 2026)
docs/FOUNDER_QUESTIONNAIRE.md            Founder questionnaire: everything I need from you to open the shop
docs/FOUNDER_SETUP.md                    Founder setup checklist (one list, in order)
docs/FOUNDER_STATUS.md                   Founder status: actions, completed work, limitations (updated 30 Dec 2026)
docs/FOUNDER_TODO.md                     Founder task list (the single list; updated 20 Dec 2026)
docs/FREE_AND_LOW_COST_ACCESS.md         Free and low-cost model access: comparison and recommendation
docs/GIVEAWAY_CAMPAIGN.md                Ramadan community giveaway: campaign pack (DRAFT, inactive)
docs/GROWTH_PLAYBOOK.md                  Growth playbook: Ramadan 2027, creators and affiliates
docs/HIFDH_PARTNERSHIP.md                Hifdh Club: partnership structures (for the founder to choose and speak to them personally)
docs/HOSTING.md                          Hosting: can Yaqeen run for less than Vercel Pro?
docs/HOSTING_DECISION.md                 Hosting and database decision (18 Dec 2026)
docs/INDEX.md                            Codebase index (generated, do not edit)
docs/INFRA_COSTS.md                      Infrastructure cost assessment (8 Dec 2026)
docs/INTEGRATIONS.md                     Integration architecture
docs/INTEGRATION_STATUS.md               Integration status and activation path (Part 4B, 6 Dec 2026)
docs/INTERNATIONAL_SHIPPING.md           International shipping (founder request, 20 Dec 2026)
docs/KNOWLEDGE_BASE.md                   Knowledge base: sources the founder shared (read 9 Dec 2026)
docs/LAUNCH.md                           Commerce launch readiness (input for Part 4)
docs/LAUNCH_AUDIT.md                     Commercial launch audit: mandatory versus optional (12 Dec 2026)
docs/LAUNCH_SETTINGS.md                  Launch settings and policy review (7 Dec 2026)
docs/LIVE_PAYMENT_ACTIVATION.md          Live payment and paid pre-order activation: one checklist (28 Dec 2026)
docs/MASTER_COMPLETION_CHECKLIST.md      Master completion checklist (28 Dec 2026, rebuilt from all 100 founder messages)
docs/MASTER_PROMPTS.md                   Master prompts (copy, fill the brackets, paste into Claude)
docs/MASTER_ROADMAP.md                   MASTER ROADMAP: permanent post-launch order, and the status of every requirement
docs/MEDIA.md                            Media & content guide
docs/MIGRATIONS_022_023.md               Migrations 022 and 023: what they are, what depends on them, whether they are needed (26 Dec 2026)
docs/MIGRATION_MANIFEST.md               Yaqeen Collective — Stage 1 Migration Audit & Manifest
docs/ON_THE_GO_KIT.md                    The Yaqeen On-the-Go Kit (name confirmed by the founder, 22 Dec 2026)
docs/OPERATIONS.md                       Operations: monitoring, recovery and the road to an AI business OS
docs/OUTREACH_DRAFTS_2026-12.md          Outreach drafts for review (20 Dec 2026)
docs/OWNER_CHECKLIST.md                  Owner checklist: the only things left that need you (7 Dec 2026)
docs/PART2.md                            Part 2 brief: stress testing, SEO, cinematic media, performance (Steps 16 to 19 as one milestone)
docs/PART4C_PREP.md                      Part 4C preparation: production launch and Shopify exit (6 Dec 2026)
docs/PART_2A_FOUNDER_CHECKLIST.md        Part 2A: everything only the founder can do, in one list
docs/PART_2A_MIGRATIONS.md               Part 2A migrations 021, 022, 023: purpose, state, recovery, verification
docs/PERFORMANCE.md                      Performance (Part 2, Step 19)
docs/PHOTOGRAPHY_BRIEF.md                Photography brief (for the next shoot)
docs/PHOTO_AUDIT.md                      Photography audit, standard and approval workflow
docs/PIPELINE_AND_PARTNERS.md            Qualified pipeline and partnership list (26 Dec 2026)
docs/POLICIES_FOR_APPROVAL.md            Legal policies for your approval (draft, 7 Dec 2026)
docs/POLICY_AUDIT.md                     Policy and legal-copy audit
docs/PREORDER_DESIGN.md                  Phased pre-order design (27 Dec 2026). Prepared, NOT enabled: no payment can be taken.
docs/PRIVACY_NOTICE_FOR_REVIEW.md        Privacy notice for your review (28 Dec 2026)
docs/PRODUCTION_ENV_PLAN.md              Production environment plan and read-only verification (16 Dec 2026)
docs/PRODUCT_READINESS.md                Product readiness and purchasing safeguards
docs/PRODUCT_REGISTER.md                 Product register: every product discussed, where it lives, and what is missing
docs/PROFIT_AND_INVENTORY.md             Profitability, cash and inventory (26 Dec 2026)
docs/RAILWAY_TRIAL.md                    Railway compatibility trial (isolated, no spend, no migration)
docs/RECOVERY.md                         Recovery, monitoring and spending limits (18 Dec 2026)
docs/RELEASE_CHECKLIST.md                Release and risk checklist (26 Dec 2026)
docs/REMOTION_LICENCE.md                 Remotion commercial licence: verified from the official licence text (26 Dec 2026)
docs/REPO_PRIVATE.md                     Making the repository private: assessment and exact steps (12 Dec 2026)
docs/RESEARCH_HOSTS.md                   Research hosts: one consolidated request (12 Dec 2026)
docs/REVIEWS.md                          Yaqeen unified reviews and customer trust system
docs/ROADMAP.md                          Yaqeen Collective — growth, CRM, dashboard & AI roadmap
docs/ROADMAP_24_33.md                    Roadmap, Steps 24 to 33: what exists, what does not, and what is next
docs/SECURITY_HARDENING_PROPOSAL.md      Security hardening proposal: Playwright MCP and Supabase MCP (9 Dec 2026)
docs/SECURITY_REVIEW.md                  Security review: Supabase advisor warnings and the GitHub repository
docs/SEO.md                              SEO, structured data and search readiness (Part 2, Step 17)
docs/SETUP.md                            Setup — Yaqeen Collective
docs/SHEMAGH_RENAMING.md                 Signature shemagh renaming (16 Dec 2026)
docs/SHOPIFY_ARCHIVE_MANIFEST.md         Shopify archive manifest (6 Dec 2026)
docs/SHOPIFY_CANCELLATION.md             Shopify cancellation gate
docs/SHOPIFY_EXIT.md                     Shopify exit plan
docs/SKILL_BACKBONE_YAQEEN.md            Skill backbone for Yaqeen: DOMAIN, REPEATED TASK, DOCUMENTED SKILL, VERIFIED AUTOMATION
docs/SOCIAL_INTEGRATIONS.md              Instagram, TikTok and video generation: what is known, what is not (11 Dec 2026)
docs/SOURCING_COMPARISON.md              Sourcing comparison and research (26 Dec 2026)
docs/STAGING.md                          Staging environment (isolated test database)
docs/STAGING_SETUP_STEPS.md              Staging setup: what only you can do (about 10 minutes)
docs/STORYTELLING.md                     Yaqeen as a media-led Islamic lifestyle brand: storytelling system (founder brief, 22 Dec 2026)
docs/STRIPE.md                           Stripe integration (Payments + Tax)
docs/THIRD_PARTY_SKILLS.md               Third-party design skills — sources, licences, pins
docs/VAT.md                              VAT: position, monitor and what to do next
docs/VIDEO_WORKFLOW.md                   Video workflow (Part 2A): honest formats, Higgsfield decision, reusable storyboards
docs/WHATSAPP_30_DAYS.md                 Yaqeen WhatsApp Channel: first 30 days
docs/WINTER_7_DAY_PLAN.md                Seven-day commercial action plan (starts the day registration opens)
docs/WINTER_ACTIVATION_CHECKLIST.md      Winter Collection activation checklist (one list; nothing opens until each line is ticked)
docs/WINTER_DROP.md                      The Winter Collection waitlist (campaign key `winter-drop`), revised 26 Dec 2026
docs/WINTER_GIFTING_PLAN.md              Winter collection and Build Your Own Gift Box: audit and plan (Dec 2026)
docs/WINTER_LAUNCH_ASSETS.md             Winter Collection waiting-list launch assets (drafts for your approval; nothing is published or sent
docs/WINTER_POSTING_PLAN.md              Winter pre-order: Instagram posting plan (design visualisations; swap in real photography when it ex
docs/WINTER_PRIVACY.md                   Winter Collection waiting list: privacy wording and what is still needed (26 Dec 2026)
docs/YAQEEN_OS_CONCEPT.md                Yaqeen OS: future concept (preserved, not started)
