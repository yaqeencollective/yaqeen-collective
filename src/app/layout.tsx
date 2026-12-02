import type { Metadata } from "next";
import Link from "next/link";
import { Cormorant_Garamond, DM_Sans } from "next/font/google";
import { Nav } from "@/components/nav";
import site from "../../data/site.json";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-dm-sans",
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`h-full ${cormorant.variable} ${dmSans.variable}`}>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-ivory focus:px-3 focus:py-2 focus:text-sm"
        >
          Skip to content
        </a>
        <Nav />
        <main id="main" className="flex-1">{children}</main>
        <footer className="mt-24 bg-ink text-ivory/70">
          <div className="mx-auto grid max-w-7xl gap-12 px-6 py-20 text-sm sm:grid-cols-3 lg:px-10">
            <div>
              <p className="font-serif text-3xl font-light text-ivory">{site.brand.tagline}</p>
              <p className="mt-5 max-w-xs font-light leading-relaxed text-ivory/50">
                {site.brand.about[0]}
              </p>
            </div>
            <div>
              <p className="mb-5 text-xs font-light uppercase tracking-widest text-ivory/30">
                Navigate
              </p>
              <ul className="space-y-3 font-light">
                <li>
                  <Link href="/pages/about" className="text-gold/80 transition-colors hover:text-gold">
                    About
                  </Link>
                </li>
                <li>
                  <Link href="/pages/faq" className="text-gold/80 transition-colors hover:text-gold">
                    FAQ
                  </Link>
                </li>
                <li>
                  <Link href="/pages/shipping" className="text-gold/80 transition-colors hover:text-gold">
                    Shipping
                  </Link>
                </li>
                <li>
                  <Link href="/pages/returns" className="text-gold/80 transition-colors hover:text-gold">
                    Returns &amp; refunds
                  </Link>
                </li>
                <li>
                  <Link href="/pages/contact" className="text-gold/80 transition-colors hover:text-gold">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="mb-5 text-xs font-light uppercase tracking-widest text-ivory/30">
                Support
              </p>
              <a
                className="text-gold/80 transition-colors hover:text-gold"
                href={`mailto:${site.brand.supportEmail}`}
              >
                {site.brand.supportEmail}
              </a>
              <p className="mt-3 font-light text-ivory/40">{site.brand.supportHours}</p>
            </div>
          </div>
          <p className="border-t border-ivory/5 py-6 text-center text-xs font-light text-ivory/30">
            © {new Date().getFullYear()} Yaqeen Collective
          </p>
        </footer>
      </body>
    </html>
  );
}
