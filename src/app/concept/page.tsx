import Link from "next/link";
import type { Metadata } from "next";
import { getConfig } from "@/lib/content";
import { SectionView } from "@/components/sections";
import { Scene } from "@/components/lab/scene";
import { IndexList } from "@/components/lab/index-list";
import { IMG } from "@/components/lab/data";
import "../lab/lab.css";

/**
 * Concept preview: the REAL homepage (your hero footage, header, every section, unchanged) with one new moment added
 * straight after the hero: the cloth unfold, then the ranges index. Isolated route, noindex, nothing on `/` changes.
 */
export const metadata: Metadata = { title: "Concept: homepage with the unfold", robots: { index: false, follow: false } };

const N = 22;

export default async function Concept() {
  const { sections } = await getConfig();
  const [first, ...rest] = sections;
  const pinned = first?.type === "hero";
  return (
    <>
      {pinned && <SectionView section={first} />}
      <div className={pinned ? "relative z-10 bg-black" : undefined}>
        <div data-lab data-embed>
          <Scene className="lab-track a-track">
            <div className="a-stage">
              <div className="a-bg" aria-hidden="true">
                <i style={{ ["--z" as string]: 0.35, left: "6%", width: "13vw" }} />
                <i style={{ ["--z" as string]: 0.7, left: "21%", width: "9vw" }} />
                <i style={{ ["--z" as string]: 1.0, left: "44%", width: "6vw" }} />
                <i style={{ ["--z" as string]: 1.4, left: "63%", width: "11vw" }} />
              </div>
              <div className="a-light" aria-hidden="true" />
              <div className="a-panel" role="img" aria-label="Embroidered cloth, folded and opening as you scroll (provisional visual)">
                <div className="a-tilt">
                  <div className="a-pleats" style={{ ["--N" as string]: N, ["--img" as string]: `url(${IMG.fabric})` }}>
                    {Array.from({ length: N }, (_, i) => (
                      <div key={i} className={`pl ${i % 2 ? "pl-in" : "pl-out"}`} style={{ ["--i" as string]: i, ["--odd" as string]: i % 2 }} />
                    ))}
                  </div>
                  <div className="a-gloss" />
                </div>
                <span className="a-tag">Concept preview</span>
              </div>
              <div className="a-copy">
                <p className="lab-eyebrow">The detail</p>
                <h2 className="t-hero">Chosen with intention.</h2>
                <p className="t-lead a-lead">Shemaghs, thobes and kufis chosen for quality, modesty and purpose.</p>
                <div className="a-actions">
                  <Link href="/shop" className="lab-btn">Shop the collection</Link>
                </div>
              </div>
            </div>
          </Scene>
          <section className="a-index">
            <p className="lab-eyebrow">The ranges</p>
            <h2 className="t-display">Four ranges, one standard.</h2>
            <IndexList />
          </section>
        </div>
        {(pinned ? rest : sections).map((s) => (
          <SectionView key={s.id} section={s} />
        ))}
      </div>
    </>
  );
}
