import { getShippingConfig, getOfferedCountries } from "@/lib/shipping-settings";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { preload } from "react-dom";
import { Inter, Cormorant_Garamond } from "next/font/google";
import { Nav } from "@/components/nav";
import { ScrollMemory } from "@/components/scroll-memory";
import { BrandLockup } from "@/components/logo";
import { BagProvider } from "@/context/bag-context";
import { NewsletterForm } from "@/components/newsletter-form";
import { NewsletterPrompt } from "@/components/newsletter-prompt";
import { WelcomePopup } from "@/components/welcome-popup";
import { loadPublicPopup } from "@/lib/popup-config";
import { Analytics } from "@/components/analytics";
import { ReferralCapture } from "@/components/referral-capture";
import { HideOn } from "@/components/hide-on";
import { SiteFlagsProvider } from "@/context/site-flags";
import { AuthForward } from "@/components/auth-forward";
import { catalogueOnly, checkoutIsLive } from "@/lib/launch-flags";
import { resolveSignup } from "@/lib/signup";
import { issuanceReady } from "@/lib/welcome-code";
import { BagDrawer } from "@/components/bag-drawer";
import { getProducts, getCollection, getPublicCollectionHandles } from "@/lib/commerce";
import { getConfig } from "@/lib/content";
import { priceLabel, toCard } from "@/lib/card";
import { RANGES } from "@/lib/ranges";
import { productAvailability } from "@/lib/availability";
import type { SearchEntry } from "@/lib/search";
import site from "../../data/site.json";
import { futureFeaturesPublic } from "@/lib/launch-flags";
import { isUpcomingProduct } from "@/lib/availability";
import { gbp } from "@/lib/shipping";
import { legalApproved } from "@/lib/legal";
import { SITE_URL, isIndexable, jsonLd, organizationJsonLd } from "@/lib/seo";
import { IconInstagram, IconTikTok, IconYouTube } from "@/components/ui/icons";
import "./globals.css";

/**
 * Inter (SIL OFL) — the same family the original Shopify (Horizon) theme used for body, headings and buttons
 * (400 body / 700 headings, 14px body). Kept as the foundation, refined with the optical-size axis so large
 * headings get the tighter "Display" cut (the Apple / Revolut feel) while text stays open and legible.
 */
const sans = Inter({ subsets: ["latin"], axes: ["opsz"], variable: "--font-sans-face", display: "swap" });
/** Italic accent — hadith and scripture only. */
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["italic"],
  variable: "--font-cormorant",
  display: "swap",
});


export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Yaqeen Collective | Shemaghs, Thobes & Islamic Essentials",
    template: "%s | Yaqeen Collective",
  },
  description:
    "Deen-driven British Muslim lifestyle brand. Premium shemaghs, Saudi thobes, Masri kufis and everyday salah essentials, chosen for quality, modesty and purpose.",
  openGraph: { siteName: "Yaqeen Collective", locale: "en_GB", type: "website", images: [{ url: "/og/home.png", width: 1200, height: 630, alt: "Yaqeen Collective" }] },
  twitter: { card: "summary_large_image", images: ["/og/home.png"] },
  // Only the production deployment is indexable; previews and staging are noindex (also enforced by the X-Robots-Tag header and robots.txt).
  ...(isIndexable() ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  viewportFit: "cover",
};

const HELP = [
  { label: "Our story", href: "/pages/about" },
  { label: "FAQ", href: "/pages/faq" },
  { label: "Shipping", href: "/pages/shipping" },
  { label: "Returns", href: "/pages/returns" },
  { label: "Contact", href: "/pages/contact" },
  { label: "Customer reviews", href: "/reviews" },
  { label: "Join the community", href: "/community" },
  { label: "Partnerships & bulk orders", href: "/partnerships" },
  ...(legalApproved() ? [{ label: "Privacy policy", href: "/pages/privacy" }, { label: "Terms of sale", href: "/pages/terms" }, { label: "Cookies", href: "/pages/cookies" }] : []),
];

function FooterCol({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <p className="t-label !text-white">{title}</p>
      <ul className="mt-2 lg:mt-4 lg:space-y-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="inline-flex min-h-11 min-w-11 items-center text-meta text-silver transition-colors duration-[var(--dur-hover)] hover:text-white lg:min-h-0 lg:min-w-0">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const SOCIALS = [
  { key: "instagram", label: "Instagram", Icon: IconInstagram },
  { key: "tiktok", label: "TikTok", Icon: IconTikTok },
  { key: "youtube", label: "YouTube", Icon: IconYouTube },
] as const;
const socialUrls = SOCIALS.map((s) => site.social[s.key]).filter(Boolean);

/** Follow icons. A network appears only once its real URL is set in data/site.json → social. */
function SocialLinks() {
  const live = SOCIALS.filter((s) => site.social[s.key]);
  if (!live.length) return null;
  return (
    <ul className="mt-3 -ml-2.5 flex items-center" aria-label="Follow Yaqeen Collective">
      {live.map(({ key, label, Icon }) => (
        <li key={key}>
          <a
            href={site.social[key]}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${label} (opens in a new tab)`}
            className="press flex h-11 w-11 items-center justify-center rounded-full text-silver transition-colors duration-[var(--dur-hover)] hover:bg-white/10 hover:text-white"
          >
            <Icon size={21} />
          </a>
        </li>
      ))}
    </ul>
  );
}

const SHOP_LINKS = [
  { label: "Shop all", href: "/shop" },
  { label: "Shemaghs", href: "/collections/signature-shemaghs" },
  { label: "Thobes", href: "/collections/saudi-thobes" },
  { label: "Kufis", href: "/collections/kufis" },
  { label: "Prayer essentials", href: "/collections/prayer-essentials" },
];
/** Drops a link to a collection that has nothing public in it (for example when its only product is private). */
const hasPublic = (open: Set<string>) => (l: { href: string }) => { const m = /^\/collections\/([^/?#]+)/.exec(l.href); return !m || open.has(m[1]); };

/** The footer "Shop" column: the same links as always, minus any range with nothing public in it. */
async function FooterShop() {
  const open = new Set(await getPublicCollectionHandles());
  return <FooterCol title="Shop" links={SHOP_LINKS.filter(hasPublic(open))} />;
}

async function FooterRanges() {
  const open = new Set(await getPublicCollectionHandles());
  return <FooterCol title="Ranges" links={[...RANGES.filter((r) => futureFeaturesPublic() || r.href !== "/gifts").map((r) => ({ label: r.title, href: r.href })).filter(hasPublic(open)), ...(futureFeaturesPublic() ? [{ label: "Winter Collection", href: "/winter" }] : [])]} />;
}

/** Reads the (cached) content config + catalogue once, so the header can render announcement, nav and search. */
async function Chrome() {
  const [config, products] = await Promise.all([getConfig(), getProducts()]);
  const open = futureFeaturesPublic();
  const publicCollections = new Set(await getPublicCollectionHandles());
  const entries: SearchEntry[] = products.filter((p) => open || !isUpcomingProduct(p)).map((p) => ({
    handle: p.handle,
    title: p.title,
    subtitle: p.subtitle,
    type: p.type,
    tags: p.tags ?? [],
    summary: p.summary,
    image: p.images[0]?.url,
    price: priceLabel(p),
    available: catalogueOnly() || productAvailability(p).canPurchase,
    label: catalogueOnly() || productAvailability(p).canPurchase ? undefined : productAvailability(p).label,
  }));
  // The Winter Collection link appears only once the founder has made the campaign public (never before).
  const winter = await import("@/lib/campaign-config").then((m) => m.loadCampaign("winter-drop")).catch(() => null);
  const baseLinks = config.nav.links.filter((l) => open || !/^\/(gifts|winter|ramadan)/.test(l.href)).filter(hasPublic(publicCollections));
  const withWinter = winter?.public && !baseLinks.some((l) => l.href === "/winter-drop") ? [...baseLinks, { label: "Winter", href: "/winter-drop" }] : baseLinks;
  const links = withWinter.some((l) => l.href === "/community") ? withWinter : [...withWinter, { label: "Community", href: "/community" }];
  return <Nav links={links} announcement={config.announcement} entries={entries} />;
}

/** A permanent, visible way into the community at the foot of every public page (not only a link in a list). */
function FooterCommunity() {
  return (
    <HideOn paths={["/community", "/whatsapp", "/links"]} prefixes={["/admin", "/checkout", "/cart", "/r/", "/giveaway"]}>
      <div className="mb-14 flex flex-col gap-5 border-b border-line pb-14 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="t-title">Yaqeen community</h2>
          <p className="t-body mt-2 max-w-md">Early access, restocks and a monthly giveaway. Free to join.</p>
        </div>
        <Link href="/community?source=footer" className="press inline-flex min-h-12 items-center self-start rounded-full bg-white px-8 text-ui font-medium text-black md:self-auto">Join the community</Link>
      </div>
    </HideOn>
  );
}

/** Footer sign-up + the quiet prompt both read the editable newsletter config. */
async function FooterSignup() {
  const { newsletter: n } = await getConfig();
  if (!n.enabled) return null;
  const view = resolveSignup(n, issuanceReady());
  return (
    <HideOn paths={["/", "/community"]} prefixes={["/admin", "/winter", "/gifts", "/products/", "/cart", "/search", "/checkout", "/pages/", "/collections/"]}>
      <div id="footer-signup" className="mb-14 grid gap-6 border-b border-line pb-14 md:grid-cols-2 md:items-end">
        <div>
          <h2 className="t-title">{view.headline}</h2>
          <p className="t-body mt-2 max-w-md">{view.body}</p>
        </div>
        <NewsletterForm config={view} source="footer" />
      </div>
    </HideOn>
  );
}
/** Feeds the bag its (tiny, serialised) catalogue so it can suggest one complementary piece. */
async function BagGate() {
  const [products, best, ship, abroad] = await Promise.all([getProducts(), getCollection("bestsellers"), getShippingConfig(), getOfferedCountries()]);
  return <BagDrawer catalog={products.filter((p) => futureFeaturesPublic() || !isUpcomingProduct(p)).map(toCard)} bestsellers={best?.products.map((p) => p.handle) ?? []} freeThreshold={ship.freeThresholdGBP} international={abroad.length > 0} />;
}
/** Footer strip: reads the live delivery threshold (dashboard-editable) rather than a build-time constant. */
async function FooterNote() {
  const ship = await getShippingConfig();
  return <p>{process.env.STRIPE_SECRET_KEY ? "Secure payments by Stripe" : `UK-based · Free UK delivery on orders of ${gbp(ship.freeThresholdGBP)} or more`}</p>;
}
async function PromptGate() {
  const { newsletter } = await getConfig();
  return <NewsletterPrompt config={newsletter} view={resolveSignup(newsletter, issuanceReady())} />;
}

/** The welcome pop-up (Admin > Growth > Pop-up). Renders nothing unless the founder has set it live. */
async function PopupGate() {
  const cfg = await loadPublicPopup();
  return cfg ? <WelcomePopup config={cfg} /> : null;
}

async function AnnouncementSpacer() {
  const { announcement } = await getConfig();
  const on = announcement.enabled && announcement.text.trim() !== "";
  return <style>{`:root{--ann-h:${on ? "2.25rem" : "0px"}}`}</style>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  // The logo is a CSS mask (not discoverable in the HTML), so without this it was fetched only after the stylesheet and painted late.
  preload("/brand/mark.svg", { as: "image", fetchPriority: "high" });
  return (
    <html lang="en-GB" className={`${sans.variable} ${cormorant.variable}`}>
      <body className="min-h-dvh bg-black font-sans text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd(organizationJsonLd({ email: site.brand.supportEmail, description: site.brand.about[0], sameAs: socialUrls })),
          }}
        />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-meta focus:font-medium focus:text-black"
        >
          Skip to content
        </a>
        <AuthForward />
        <SiteFlagsProvider value={{ checkoutLive: checkoutIsLive(), catalogueOnly: catalogueOnly() }}>
        <BagProvider>
          <Suspense>
            <AnnouncementSpacer />
            <Chrome />
          </Suspense>
          <Suspense><BagGate /></Suspense>
          <Suspense><PromptGate /></Suspense>
          <Suspense><PopupGate /></Suspense>
          <Suspense><Analytics /></Suspense>
          <ReferralCapture />
          <main id="main">{children}</main>
          <Suspense><ScrollMemory /></Suspense>

          <footer className="border-t border-line">
            <div className="wrap pb-8 pt-12 md:pt-[var(--space-section)]">
              <Suspense><FooterCommunity /></Suspense>
              <Suspense><FooterSignup /></Suspense>
              <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.2fr] lg:gap-12">
                <div className="col-span-2 lg:col-span-1">
                  <BrandLockup />
                  <p className="mt-4 max-w-xs text-meta leading-relaxed text-silver">{site.brand.tagline}</p>
                  <SocialLinks />
                </div>
                <Suspense fallback={<FooterCol title="Shop" links={SHOP_LINKS.slice(0, 4)} />}><FooterShop /></Suspense>
                <Suspense fallback={<FooterCol title="Ranges" links={RANGES.filter((r) => r.href !== "/gifts" && r.href !== "/collections/yaqeen-essentials").map((r) => ({ label: r.title, href: r.href }))} />}><FooterRanges /></Suspense>
                <FooterCol title="Help" links={HELP} />
                <div className="col-span-2 lg:col-span-1">
                  <p className="t-label !text-white">Support</p>
                  <a href={`mailto:${site.brand.supportEmail}`} className="-mt-1 inline-flex min-h-11 items-center text-meta text-silver transition-colors hover:text-white">
                    {site.brand.supportEmail}
                  </a>
                  <p className="mt-2.5 max-w-xs text-meta leading-relaxed text-ash">{site.brand.supportHours}</p>
                </div>
              </div>

              <div className="mt-12 flex flex-col gap-2 border-t border-line pt-6 text-fine text-ash sm:flex-row sm:justify-between">
                <p>© Yaqeen Collective</p>
                <Suspense fallback={<p>UK-based</p>}><FooterNote /></Suspense>
              </div>
            </div>
          </footer>
        </BagProvider>
        </SiteFlagsProvider>
      </body>
    </html>
  );
}
