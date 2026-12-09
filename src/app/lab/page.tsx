import Link from "next/link";

const CONCEPTS = [
  { href: "/lab/a", name: "A  The Art of Intention", line: "Cloth that unfolds. A pleated plane opens as you scroll, the pointer lifts it toward the light, type is part of the scene.", pick: "Recommended" },
  { href: "/lab/b", name: "B  A Day in Light", line: "One object, one day. Scroll moves the sun across the product; the pointer is a second lamp.", pick: "Strong gifting and Ramadan story" },
  { href: "/lab/c", name: "C  The Living Collection", line: "A shelf in depth. Scroll travels along the collection, the pointer shifts the planes, the nearest piece rises.", pick: "Best for catalogue discovery" },
];

export default function LabIndex() {
  return (
    <div className="lab-index">
      <p className="lab-eyebrow">Creative A prototype, not the storefront</p>
      <h1 className="t-display">Three directions, one working mechanic each.</h1>
      <p className="t-lead">Scroll, move the cursor, open the menu. Visuals use existing campaign photographs as provisional layers; they are not final art direction and not clean product plates.</p>
      <ul>
        {CONCEPTS.map((c) => (
          <li key={c.href}>
            <Link href={c.href} data-cursor="Open">
              <span className="t-sub">{c.name}</span>
              <span className="t-body">{c.line}</span>
              <span className="lab-tag">{c.pick}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
