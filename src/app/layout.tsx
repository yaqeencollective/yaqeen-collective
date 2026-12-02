import type { Metadata } from "next";
import Link from "next/link";
import { Inter, Cormorant_Garamond } from "next/font/google";
import { Nav } from "@/components/nav";
import { BagProvider } from "@/context/bag-context";
import { BagDrawer } from "@/components/bag-drawer";
import site from "../../data/site.json";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`h-full ${inter.variable} ${cormorant.variable}`}>
      <body className="flex min-h-full flex-col font-sans pt-16">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow-lg"
        >
          Skip to content
        </a>
        <BagProvider>
          <Nav />
          <BagDrawer />
          <main id="main" className="flex-1">
            {children}
          </main>
          <footer className="mt-24 bg-zinc-900 text-white/70">
            <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 text-sm sm:grid-cols-2 lg:grid-cols-4 lg:px-10">
              <div className="sm:col-span-2 lg:col-span-1">
                <p className="text-xl font-bold tracking-tight text-white">{site.brand.name}</p>
                <p className="mt-1 font-serif text-lg font-light italic text-gold/80">{site.brand.tagline}</p>
                <p className="mt-4 max-w-xs text-sm font-light leading-relaxed text-white/50">
                  {site.brand.about[0]}
                </p>
              </div>
              <div>
                <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-white/30">Shop</p>
                <ul className="space-y-2.5">
                  {site.navigation.slice(0, 4).map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} className="text-white/60 transition-colors hover:text-gold">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-white/30">Company</p>
                <ul className="space-y-2.5">
                  <li><Link href="/pages/about" className="text-white/60 transition-colors hover:text-gold">About us</Link></li>
                  <li><Link href="/pages/faq" className="text-white/60 transition-colors hover:text-gold">FAQ</Link></li>
                  <li><Link href="/pages/shipping" className="text-white/60 transition-colors hover:text-gold">Shipping</Link></li>
                  <li><Link href="/pages/returns" className="text-white/60 transition-colors hover:text-gold">Returns</Link></li>
                </ul>
              </div>
              <div>
                <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-white/30">Support</p>
                <a
                  href={`mailto:${site.brand.supportEmail}`}
                  className="text-white/60 transition-colors hover:text-gold"
                >
                  {site.brand.supportEmail}
                </a>
                <p className="mt-3 text-xs font-light leading-relaxed text-white/30">
                  {site.brand.supportHours}
                </p>
              </div>
            </div>
            <div className="border-t border-white/5 px-6 py-6 text-center text-xs text-white/25">
              © 2025 Yaqeen Collective. All rights reserved.
            </div>
          </footer>
        </BagProvider>
      </body>
    </html>
  );
}
