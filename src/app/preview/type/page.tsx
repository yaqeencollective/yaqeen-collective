import { getProduct, formatMoney } from "@/lib/commerce";

export const metadata = { title: "Type comparison" };

const NAV = ["Shop", "Shemaghs", "Thobes", "Kufis", "Prayer essentials", "Gifts"];
const BODY = "Yaqeen is a British Muslim brand for menswear and everyday Islamic essentials, chosen for quality, modesty and purpose.";
const FACES = [
  { cls: "tb-f1", name: "A · Inter (current face, tuned)", note: "Optical-size axis, neutral, closest to SF Pro in rhythm. Tracking eased from -0.028em to -0.022em." },
  { cls: "tb-f2", name: "B · Geist", note: "Sharper, more technical. Crisp numerals. Slightly cooler." },
  { cls: "tb-f3", name: "C · Instrument Sans", note: "Warmer, slightly narrower. More editorial, more fashion." },
];

export default async function TypeBoard() {
  const p = await getProduct("al-mukallah-royal-black").catch(() => null);
  const title = p?.title ?? "Al-Mukallah Edition";
  const price = p ? formatMoney(p.priceRange.min) : null;
  return (
    <div data-face="inter">
      <header className="wrap top-pad pb-10">
        <p className="pv-tag">Typography directions on real Yaqeen content (same scale, same weights, only the face and its tracking differ)</p>
        <h1 className="t-display mt-3 max-w-[18ch]">One refined system, three candidate faces.</h1>
      </header>
      <div className="tb">
        {FACES.map((f) => (
          <section key={f.cls} className={f.cls}>
            <h3 className="tb-name">{f.name}</h3>
            <p className="t-small">{f.note}</p>
            <div className="tb-nav t-nav">{NAV.map((n) => <span key={n}>{n}</span>)}</div>
            <div>
              <h2 className="t-hero">Designed with intention.</h2>
              <p className="t-lead mt-4">Worn with Yaqeen.</p>
            </div>
            <div>
              <h3 className="t-display">Collections</h3>
              <p className="t-body mt-3">For the masjid, Jumu&apos;ah, Eid and every day.</p>
            </div>
            <div className="tb-card">
              <h4 className="t-sub">{title}</h4>
              <p className="t-small">Shemagh</p>
              {price && <p className="tb-price">{price}</p>}
            </div>
            <p className="t-body">{BODY}</p>
            <span className="tb-btn">Shop the collection</span>
            <div className="tb-mobile" aria-label="Mobile sample">
              <p className="t-small">Mobile, 390 wide</p>
              <h2 className="t-hero" style={{ fontSize: "2.75rem" }}>Designed with intention.</h2>
              <p className="t-lead" style={{ fontSize: "1.0625rem" }}>Worn with Yaqeen.</p>
              <span className="tb-btn">Shop the collection</span>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
