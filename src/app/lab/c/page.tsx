import Link from "next/link";
import { Scene } from "@/components/lab/scene";
import { IMG } from "@/components/lab/data";

export const metadata = { title: "Creative lab C: The Living Collection" };

const ITEMS = [
  { n: "Ar-Rawdah Edition", h: "/products/shemagh-ar-rawdah-pristine-white-with-red-cream-embroidery", s: IMG.rawdah, z: 0.6 },
  { n: "Al-Mukallah Edition", h: "/products/al-mukallah-royal-black", s: IMG.mukallah, z: 1.1 },
  { n: "As-Sayyani Edition", h: "/products/as-sayyani", s: IMG.sayyani, z: 0.4 },
  { n: "White Saudi Thobe", h: "/products/white-saudi-thobe-ad-daffa", s: IMG.thobeWhite, z: 1.3 },
  { n: "Al-Bahiyyah Edition", h: "/products/al-bahiyyah", s: IMG.bahiyyah, z: 0.7 },
  { n: "Masri Banded Kufi", h: "/products/masri-banded-kufi", s: IMG.kufi, z: 1.0 },
];

export default function ConceptC() {
  return (
    <>
      <Scene className="lab-track c-track">
        <div className="c-stage">
          <div className="c-copy">
            <p className="lab-eyebrow">The Living Collection</p>
            <h1 className="t-hero">Walk the collection.</h1>
          </div>
          <ul className="c-rail">
            {ITEMS.map((it, i) => (
              <li key={it.h} style={{ ["--f" as string]: (i / (ITEMS.length - 1)).toFixed(3), ["--z" as string]: it.z }}>
                <Link href={it.h} data-cursor="View">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.s} alt={it.n} loading={i < 2 ? "eager" : "lazy"} decoding="async" />
                  <span>{it.n}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="a-tag c-tag">Concept preview</p>
        </div>
      </Scene>
      <section className="a-end"><h2 className="t-display">Every piece, in its own light.</h2><Link href="/shop" className="lab-btn" data-cursor="Shop">Shop everything</Link></section>
    </>
  );
}
