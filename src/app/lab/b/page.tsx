import Link from "next/link";
import { Scene } from "@/components/lab/scene";
import { IMG } from "@/components/lab/data";

export const metadata = { title: "Creative lab B: A Day in Light" };

export default function ConceptB() {
  return (
    <>
      <Scene className="lab-track b-track">
        <div className="b-stage">
          <div className="b-sky" aria-hidden="true" />
          <div className="b-frame" data-cursor="Light" role="img" aria-label="Campaign photograph lit by a moving sun (provisional visual)">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.mukallah} alt="" decoding="async" />
            <div className="b-dawn" /><div className="b-dusk" /><div className="b-lamp" />
            <span className="a-tag">Concept preview</span>
          </div>
          <div className="b-words" aria-hidden="true">
            <span style={{ ["--c" as string]: 0.08 }}>Fajr</span>
            <span style={{ ["--c" as string]: 0.5 }}>Midday</span>
            <span style={{ ["--c" as string]: 0.92 }}>Maghrib</span>
          </div>
          <div className="b-copy">
            <p className="lab-eyebrow">A Day in Light</p>
            <h1 className="t-hero">One piece,<br />every hour of the day.</h1>
            <Link href="/shop" className="lab-btn" data-cursor="Shop">Shop the collection</Link>
          </div>
        </div>
      </Scene>
      <section className="a-end"><h2 className="t-display">Light changes. The piece stays.</h2><Link href="/lab" className="lab-link">Back to the three directions</Link></section>
    </>
  );
}
