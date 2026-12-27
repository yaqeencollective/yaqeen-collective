/**
 * Content model for everything the founder can change without touching code.
 * Shapes are plain JSON so they live equally well in data/content.json and in
 * Supabase `site_content` rows (`media.<slot>` and `config.<key>`).
 */

export type MediaKind = "image" | "video";
export type Focal = { x: number; y: number }; // 0–100, % from left / top

export type MediaAsset = {
  kind: MediaKind;
  /** Desktop / default file. For video: the 1080p (or 4K) delivery rendition. */
  url: string;
  /** Portrait rendition served on phones (video: ~720×1280, image: 4:5). Falls back to `url`. */
  mobileUrl?: string;
  /** Optional VP9/AV1 WebM renditions — smaller at the same quality; browsers pick the first they can play. */
  webmUrl?: string;
  mobileWebmUrl?: string;
  /** Optional genuine 4K (3840 wide) renditions, used only by large landscape screens (2200px+ wide). Never an upscale of 1080p. */
  url4k?: string;
  webm4kUrl?: string;
  /** Crisp still shown before the video plays, on slow connections and for reduced-motion. */
  poster?: string;
  mobilePoster?: string;
  alt?: string;
  /** Concept or illustrative imagery, not the confirmed product. Shown with a visible "Concept preview" label wherever it appears. */
  preview?: boolean;
  /** Crop anchor so the subject stays in frame: desktop and mobile separately. */
  focal?: Focal;
  mobileFocal?: Focal;
};

export type Cta = { label: string; href: string; style?: "primary" | "outline" };

type Base = { id: string; enabled?: boolean };

export type HeroSection = Base & {
  type: "hero";
  media?: string; // media slot key
  eyebrow?: string;
  heading: string;
  sub?: string;
  ctas?: Cta[];
  /** 0–100: strength of the darkening scrim over the media. */
  overlay?: number;
  align?: "left" | "center";
};
export type StatementSection = Base & { type: "statement"; eyebrow?: string; text: string; cta?: Cta; links?: { label: string; href: string }[] };
export type FeatureSection = Base & {
  type: "feature";
  media?: string; // slot key
  product?: string; // handle — used for the picture (and price) when the slot is empty
  eyebrow?: string;
  heading: string;
  body?: string;
  cta?: Cta;
  layout?: "split" | "split-reverse" | "overlay";
};
export type ProductsSection = Base & {
  type: "products";
  eyebrow?: string;
  heading: string;
  collection: string; // handle
  cta?: Cta;
  limit?: number;
};
export type CollectionsSection = Base & {
  type: "collections";
  heading?: string;
  sub?: string;
  /** tiles = photography visible by default (editorial grid); index = large type rows. */
  layout?: "tiles" | "index";
  items: { handle: string; title: string; blurb?: string; media?: string }[];
};
/** Large calligraphic mark on pure black with a short statement — the brand moment. */
export type BrandSection = Base & { type: "brand"; text?: string; eyebrow?: string; cta?: Cta };
/** Shop by occasion: tiles into occasion collections. `soon` tiles link to the Ramadan reserve page and never claim stock. */
export type OccasionsSection = Base & {
  type: "occasions";
  heading?: string;
  sub?: string;
  /** Show "coming soon" entries. Off by default: nothing unlaunched appears publicly until the owner switches it on. */
  showComingSoon?: boolean;
  /** `gift: true` items render only when the collection holds at least one available product tagged "validated". */
  items: { handle: string; title: string; blurb?: string; media?: string; soon?: boolean; gift?: boolean; href?: string }[];
};
/** Prominent social proof. Aggregate from site.json; individual reviews only from an imported Judge.me export. */
export type ReviewsSection = Base & { type: "reviews"; heading?: string; limit?: number };
/** Compact, factual delivery / returns / checkout row. Items with `needs: "checkout"` show only when payments are live. */
export type TrustSection = Base & { type: "trust"; items: { title: string; text: string; href?: string; needs?: "checkout" }[] };
/** Incentivised community sign-up (reads config.newsletter). */
export type CommunitySection = Base & { type: "community" };
/** Winter Collection feature. Renders only when the founder has made the campaign public; otherwise nothing. */
export type WinterSection = Base & { type: "winter" };
export type ValuesSection = Base & { type: "values"; items: { title: string; text: string }[] };
export type ClosingSection = Base & { type: "closing"; heading: string; cta?: Cta };

export type Section =
  | HeroSection
  | WinterSection
  | BrandSection
  | StatementSection
  | FeatureSection
  | ProductsSection
  | CollectionsSection
  | ValuesSection
  | OccasionsSection
  | ReviewsSection
  | TrustSection
  | CommunitySection
  | ClosingSection;
export type SectionType = Section["type"];

export type Announcement = { enabled: boolean; text: string; href?: string };
export type NavLink = { label: string; href: string };
export type NavConfig = { links: NavLink[] };

/** Newsletter + first-order incentive. Edited from the founder dashboard (`config.newsletter`). */
export type NewsletterConfig = {
  enabled: boolean;
  headline: string;
  body: string;
  /** Primary button text on the community landing page / section while a discount is active. */
  cta: string;
  /** Button text when no discount is active (the default). */
  joinCta?: string;
  /** What subscribers genuinely receive. List only what is delivered; nothing here promises a discount. */
  benefits?: string[];
  /** Shown instead of `body` while the incentive is active. */
  incentiveBody: string;
  /**
   * The incentive is shown ONLY when `enabled` AND `approved` (owner sign-off after checking margin in the dashboard).
   * Codes are issued only when Supabase + Stripe are connected. Off by default.
   */
  incentive: { enabled: boolean; approved: boolean; percent: number; label: string };
  consentText: string;
  /** Non-intrusive prompt: appears once, after the visitor has engaged, never on first paint. */
  prompt: { enabled: boolean; delaySeconds: number; scrollPercent: number; cooldownDays: number };
};

export type SiteConfig = {
  newsletter: NewsletterConfig;
  sections: Section[];
  announcement: Announcement;
  nav: NavConfig;
};

export type SiteContent = {
  media: Record<string, MediaAsset>;
  config: SiteConfig;
};
