import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Carlito, Cormorant_Garamond } from "next/font/google";
import { Nav } from "@/components/nav";
import { BrandLockup } from "@/components/logo";
import { BagProvider } from "@/context/bag-context";
import { BagDrawer } from "@/components/bag-drawer";
import { getProducts } from "@/lib/commerce";
import { getConfig } from "@/lib/content";
import { priceLabel } from "@/lib/card";
import type { SearchEntry } from "@/lib/search";
import site from "../../data/site.json";
import "./globals.css";

/**
 * Carlito (SIL OFL, self-hosted at build by next/font) — the open-licence, metric-identical twin of Calibri.
 * The brand asked for Calibri; Calibri itself is Microsoft-licensed and cannot be served as a web font, so devices
 * that have it installed get the real thing (see --font-sans) and everyone else gets Carlito, which looks the same.
 */
const sans = Carlito({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-sans-face", display: "swap" });
/** Italic accent — hadith and scripture only. */
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Yaqeen Collective — Shemaghs, Thobes & Islamic Essentials",
    template: "%s | Yaqeen Collective",
  },
  description:
    "Deen-driven British Muslim lifestyle brand. Premium shemaghs, Saudi thobes, Masri kufis and everyday salah essentials, chosen for quality, modesty and purpose.",
  openGraph: { siteName: "Yaqeen Collective", locale: "en_GB", type: "website" },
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
];

function FooterCol({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <p className="t-label !text-white">{title}</p>
      <ul className="mt-4 space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-[16px] text-silver transition-colors duration-300 hover:text-white">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Reads the (cached) content config + catalogue once, so the header can render announcement, nav and search. */
async function Chrome() {
  const [config, products] = await Promise.all([getConfig(), getProducts()]);
  const entries: SearchEntry[] = products.map((p) => ({
    handle: p.handle,
    title: p.title,
    subtitle: p.subtitle,
    type: p.type,
    tags: p.tags ?? [],
    summary: p.summary,
    image: p.images[0]?.url,
    price: priceLabel(p),
    available: p.availableForSale,
  }));
  return <Nav links={config.nav.links} announcement={config.announcement} entries={entries} />;
}

async function AnnouncementSpacer() {
  const { announcement } = await getConfig();
  const on = announcement.enabled && announcement.text.trim() !== "";
  return <style>{`:root{--ann-h:${on ? "2.25rem" : "0px"}}`}</style>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${sans.variable} ${cormorant.variable}`}>
      <body className="min-h-dvh bg-black font-sans text-white">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-black"
        >
          Skip to content
        </a>
        <BagProvider>
          <Suspense>
            <AnnouncementSpacer />
            <Chrome />
          </Suspense>
          <BagDrawer />
          <main id="main">{children}</main>

          <footer className="border-t border-line">
            <div className="wrap pb-10 pt-16 md:pt-20">
              <div className="grid gap-12 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
                <div>
                  <BrandLockup />
                  <p className="mt-6 max-w-xs text-[16px] leading-relaxed text-silver">{site.brand.tagline}</p>
                </div>
                <FooterCol
                  title="Shop"
                  links={[
                    { label: "Shop all", href: "/shop" },
                    { label: "Shemaghs", href: "/collections/signature-shemaghs" },
                    { label: "Thobes", href: "/collections/saudi-thobes" },
                    { label: "Kufis", href: "/collections/kufis" },
                    { label: "Prayer essentials", href: "/collections/prayer-essentials" },
                  ]}
                />
                <FooterCol title="Help" links={HELP} />
                <div>
                  <p className="t-label !text-white">Support</p>
                  <a href={`mailto:${site.brand.supportEmail}`} className="mt-4 block text-[16px] text-silver transition-colors hover:text-white">
                    {site.brand.supportEmail}
                  </a>
                  <p className="mt-2.5 max-w-[16rem] text-[15px] leading-relaxed text-ash">{site.brand.supportHours}</p>
                </div>
              </div>

              <div className="mt-16 flex flex-col gap-2 border-t border-line pt-6 text-[14px] text-ash sm:flex-row sm:justify-between">
                <p>© Yaqeen Collective</p>
                <p>Secure payments by Stripe</p>
              </div>
            </div>
          </footer>
        </BagProvider>
      </body>
    </html>
  );
}
