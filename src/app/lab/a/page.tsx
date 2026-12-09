import Link from "next/link";
import { Scene } from "@/components/lab/scene";
import { IndexList } from "@/components/lab/index-list";
import { IMG } from "@/components/lab/data";

const N = 22;

export const metadata = { title: "Creative lab A: The Art of Intention" };

export default function ConceptA() {
  return (
    <>
      <Scene className="lab-track a-track">
        <div className="a-stage">
          <div className="a-bg" aria-hidden="true">
            <i style={{ ["--z" as string]: 0.35, left: "6%", width: "13vw" }} />
            <i style={{ ["--z" as string]: 0.7, left: "21%", width: "9vw" }} />
            <i style={{ ["--z" as string]: 1.0, left: "44%", width: "6vw" }} />
            <i style={{ ["--z" as string]: 1.4, left: "63%", width: "11vw" }} />
            <i style={{ ["--z" as string]: 0.5, left: "88%", width: "7vw" }} />
          </div>
          <div className="a-light" aria-hidden="true" />
          <div className="a-panel" data-cursor="Unfold" role="img" aria-label="Embroidered cloth, folded and opening as you scroll (provisional visual)">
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
            <p className="lab-eyebrow">Yaqeen Collective</p>
            <h1 className="t-hero">
              <span className="ln"><span>Worn with</span></span>
              <span className="ln"><span>intention.</span></span>
            </h1>
            <p className="t-lead a-lead">Shemaghs, thobes and kufis chosen for quality, modesty and purpose.</p>
            <div className="a-actions">
              <Link href="/shop" className="lab-btn" data-cursor="Shop">Shop the collection</Link>
              <a href="#index" className="lab-link">See the ranges</a>
            </div>
          </div>
          <div className="a-hint" aria-hidden="true"><span>Scroll</span><i /></div>
        </div>
      </Scene>

      <section id="index" className="a-index">
        <p className="lab-eyebrow">The ranges</p>
        <h2 className="t-display">Four ranges, one standard.</h2>
        <IndexList />
      </section>

      <section className="a-end">
        <h2 className="t-display">Made to be worn, given and kept.</h2>
        <Link href="/shop" className="lab-btn" data-cursor="Shop">Shop everything</Link>
      </section>
    </>
  );
}
