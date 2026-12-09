import Link from "next/link";
import Image from "next/image";
import { Scene } from "@/components/lab/scene";
import { Media } from "@/components/ui/media";
import { IMG } from "@/components/lab/data";

export const metadata = { title: "Hero directions" };

const Copy = ({ tag }: { tag: string }) => (
  <>
    <p className="hc-tag pv-tag">{tag}</p>
    <div className="hc-copy">
      <h2 className="t-hero">Designed with intention.</h2>
      <p className="t-lead">Worn with Yaqeen.</p>
      <div className="hc-row">
        <Link href="/shop" className="tb-btn">Shop the collection</Link>
        <Link href="/collections/signature-shemaghs" className="t-nav underline underline-offset-[6px] decoration-white/40 hover:decoration-white">Shop shemaghs</Link>
      </div>
    </div>
  </>
);

/** Three genuinely different compositions, all from real Yaqeen assets (no generation, no stock). */
export default function HeroDirections() {
  return (
    <div data-face="inter">
      {/* A: the product in darkness. A travelling light (follows the pointer) reveals the real embroidered cloth. */}
      <Scene as="section" className="hc">
        <div className="hcA-wash" aria-hidden />
        <div className="hcA-cloth">
          <Image src={IMG.fabric} alt="Embroidered border on white cloth" fill sizes="(max-width: 860px) 70vw, 40vw" priority style={{ objectFit: "cover" }} />
        </div>
        <Copy tag="A · The product in darkness" />
      </Scene>

      {/* B: the original footage, now with a scroll-controlled camera that pushes toward the subject and pointer depth. */}
      <Scene className="hcB-track">
        <div className="hc hcB-stick">
          <div className="hcB-cam"><Media slot="home.hero" alt="" sizes="100vw" /></div>
          <div className="hcB-shade" aria-hidden />
          <Copy tag="B · The living scene (your footage, camera moves as you scroll)" />
        </div>
      </Scene>

      {/* C: the editorial campaign. One real campaign frame, type on black, slow push and parallax. */}
      <Scene as="section" className="hc">
        <div className="hcC-frame">
          <Image src={IMG.mukallah} alt="Al-Mukallah edition shemagh, campaign image" fill sizes="(max-width: 860px) 100vw, 62vw" style={{ objectFit: "cover" }} />
        </div>
        <Copy tag="C · The editorial campaign" />
      </Scene>
    </div>
  );
}
