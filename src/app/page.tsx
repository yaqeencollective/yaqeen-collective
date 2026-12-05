import type { Metadata } from "next";
import { getConfig } from "@/lib/content";
import { jsonLd, websiteJsonLd } from "@/lib/seo";
import { SectionView } from "@/components/sections";

export const metadata: Metadata = { title: { absolute: "Yaqeen Collective | Shemaghs, Thobes & Islamic Essentials" }, alternates: { canonical: "/" } };

/**
 * The homepage is an ordered list of sections defined in content config
 * (data/content.json locally, Supabase `site_content` → `config.home.sections` when live).
 * Reorder, edit or switch sections off there — no code changes needed.
 */
export default async function Home() {
  const { sections } = await getConfig();
  // The hero stays pinned (CSS sticky) while everything after it slides over like a curtain; the light falls away as it closes.
  const [first, ...rest] = sections;
  const pinned = first?.type === "hero";
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(websiteJsonLd()) }} />
      {pinned && <SectionView section={first} />}
      <div className={pinned ? "relative z-10 bg-black" : undefined}>
        {(pinned ? rest : sections).map((s) => (
          <SectionView key={s.id} section={s} />
        ))}
      </div>
    </>
  );
}
