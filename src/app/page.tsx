import { getConfig } from "@/lib/content";
import { SectionView } from "@/components/sections";

/**
 * The homepage is an ordered list of sections defined in content config
 * (data/content.json locally, Supabase `site_content` → `config.home.sections` when live).
 * Reorder, edit or switch sections off there — no code changes needed.
 */
export default async function Home() {
  const { sections } = await getConfig();
  return (
    <>
      {sections.map((s) => (
        <SectionView key={s.id} section={s} />
      ))}
    </>
  );
}
