import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Inter, Cormorant_Garamond, Noto_Kufi_Arabic } from "next/font/google";
import { Nav } from "@/components/nav";
import { Dock } from "@/components/dock";
import { Wordmark } from "@/components/wordmark";
import { BagProvider } from "@/context/bag-context";
import { BagDrawer } from "@/components/bag-drawer";
import site from "../../data/site.json";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
/** Italic accent — hadith and scripture only. */
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["italic"],
  variable: "--font-cormorant",
  display: "swap",
});
const kufi = Noto_Kufi_Arabic({ subsets: ["arabic"], weight: ["600"], variable: "--font-kufi", display: "swap" });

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

const SHOP = [
  { label: "Shemaghs", href: "/collections/signature-shemaghs" },
  { label: "Thobes", href: "/collections/saudi-thobes" },
  { label: "Kufis", href: "/collections/kufis" },
  { label: "Prayer Essentials", href: "/collections/prayer-essentials" },
];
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
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ash">{title}</p>
      <ul className="mt-5 space-y-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-[15px] text-silver transition-colors duration-300 hover:text-snow">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${inter.variable} ${cormorant.variable} ${kufi.variable}`}>
      <body className="min-h-dvh bg-black font-sans text-snow">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-snow focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-black"
        >
          Skip to content
        </a>
        <BagProvider>
          <Suspense>
            <Nav />
            <Dock />
          </Suspense>
          <BagDrawer />
          <main id="main">{children}</main>

          <footer className="relative mt-32 overflow-hidden border-t border-line bg-obsidian">
            <div aria-hidden className="lattice pointer-events-none absolute inset-0 opacity-[0.05] [mask-image:radial-gradient(60%_80%_at_50%_0%,#000,transparent)]" />
            <div className="relative mx-auto max-w-[1400px] px-5 pb-10 pt-20 lg:px-10">
              <div className="grid gap-14 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
                <div>
                  <Wordmark />
                  <p className="headline mt-8 max-w-sm text-[1.6rem] text-snow">{site.brand.tagline}</p>
                  <p className="mt-4 max-w-xs text-sm leading-relaxed text-silver">{site.brand.about[0]}</p>
                </div>
                <FooterCol title="Shop" links={[{ label: "Shop all", href: "/shop" }, ...SHOP]} />
                <FooterCol title="Help" links={HELP} />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ash">Support</p>
                  <a href={`mailto:${site.brand.supportEmail}`} className="mt-5 block text-[15px] text-gold">
                    {site.brand.supportEmail}
                  </a>
                  <p className="mt-3 max-w-[16rem] text-[13px] leading-relaxed text-ash">{site.brand.supportHours}</p>
                </div>
              </div>

              <p aria-hidden className="font-arabic mt-20 select-none text-center text-[clamp(6rem,24vw,18rem)] font-semibold leading-[0.8] text-white/[0.035]">
                يقين
              </p>

              <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 pb-28 text-xs text-ash sm:flex-row sm:justify-between lg:pb-0">
                <p>© Yaqeen Collective. All rights reserved.</p>
                <p>Secure payments by Stripe</p>
              </div>
            </div>
          </footer>
        </BagProvider>
      </body>
    </html>
  );
}
