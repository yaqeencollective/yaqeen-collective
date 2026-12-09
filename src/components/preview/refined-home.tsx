import { getConfig } from "@/lib/content";
import { SectionView } from "@/components/sections";
import { Station } from "./station";
import type { Section } from "@/lib/content/types";


/** Copy edits only where they improve the page; everything commercial (links, products, shipping lines) is untouched. */
function refine(sections: Section[]): Section[] {
  return sections.map((s) => {
    if (s.type === "hero") {
      return {
        ...s,
        heading: "Designed with intention.",
        sub: "Worn with Yaqeen.",
        ctas: [
          { label: "Shop the collection", href: "/shop", style: "primary" as const },
          { label: "Shop shemaghs", href: "/collections/signature-shemaghs", style: "outline" as const },
        ],
      };
    }
    if (s.type === "collections") {
      return {
        ...s,
        sub: "For the masjid, Jumu'ah, Eid and every day.",
        items: s.items.map((i) => (i.handle === "signature-shemaghs" ? { ...i, blurb: "Signature and lightweight" } : i.handle === "prayer-essentials" ? { ...i, blurb: "For salah, wherever you are" } : i)),
      };
    }
    if (s.type === "statement") {
      return { ...s, text: "Yaqeen is a British Muslim brand for menswear and everyday Islamic essentials, chosen for quality, modesty and purpose." };
    }
    return s;
  });
}

export async function RefinedHome({ face }: { face: "inter" | "geist" | "instrument" }) {
  const { sections } = await getConfig();
  const [first, ...rest] = refine(sections);
  const pinned = first?.type === "hero";
  return (
    <div data-face={face}>
      {pinned && <SectionView section={first} />}
      <div className={pinned ? "relative z-10 bg-black" : undefined}>
        <Station />
        {(pinned ? rest : sections).map((s) => (
          <SectionView key={s.id} section={s} />
        ))}
      </div>
    </div>
  );
}
