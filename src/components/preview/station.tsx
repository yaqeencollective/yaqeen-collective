import Image from "next/image";
import Link from "next/link";
import { Scene } from "@/components/lab/scene";
import { IMG } from "@/components/lab/data";

const B = "/media/products/FullSizeRender_62807020-9d95-492f-98e9-286f7f3fdfd6.jpg";

/**
 * The material station: after the hero, the camera moves to a genuine close-up. A travelling light crosses the real
 * embroidered cloth, a framed window opens to full bleed (matching element carried into the next scene), then the
 * collection follows. Native scrolling, one sticky stage, compositor properties only. Captions state only what is visible.
 */
export function Station() {
  return (
    <Scene className="st-track st-open">
      <div className="st-stage">
        <Image src={IMG.fabric} alt="Embroidered border on white cloth, close up" fill sizes="100vw" className="st-img a" />
        <Image src={B} alt="" fill sizes="100vw" className="st-img b" aria-hidden />
        <div className="st-light" aria-hidden />
        <div className="st-label" aria-hidden>
          <span className="st-l1"><b>01</b> Embroidered border</span>
          <span className="st-l2"><b>02</b> Embroidered motif</span>
        </div>
        <div className="st-copy">
          <p className="pv-tag">The cloth</p>
          <h2 className="t-display mt-3">Look closer.</h2>
          <p className="t-lead mt-4">Every border is embroidered. See it up close, then choose yours.</p>
        </div>
        <div className="st-end">
          <p className="t-sub">Choose yours.</p>
          <Link href="/shop" className="tb-btn">Shop the collection</Link>
        </div>
      </div>
    </Scene>
  );
}
