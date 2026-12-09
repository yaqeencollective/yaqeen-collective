import Link from "next/link";
import type { Metadata } from "next";
import "./preview.css";

/** Isolated design previews. noindex, nothing here touches the live storefront or commerce code. */
export const metadata: Metadata = { robots: { index: false, follow: false }, title: "Design preview" };

const LINKS = [
  ["/", "Original (baseline)"],
  ["/preview/type", "Type comparison"],
  ["/preview/hero", "Hero directions"],
  ["/preview/inter", "Refined home: Inter"],
  ["/preview/geist", "Refined home: Geist"],
  ["/preview/instrument", "Refined home: Instrument Sans"],
] as const;

export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-refined>
      <details className="pv-menu">
        <summary>Design preview</summary>
        <nav aria-label="Preview sections">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href}>{label}</Link>
          ))}
        </nav>
      </details>
      {children}
    </div>
  );
}
