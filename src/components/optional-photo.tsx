import { getMedia } from "@/lib/content";
import { Media } from "./ui/media";

/**
 * A photograph band that exists only when its media slot has been filled. Nothing is invented and no empty dark rectangle
 * stands in for a missing photograph. Concept imagery carries its own "Concept preview" label (see ui/media.tsx).
 */
export async function OptionalPhoto({ slot, ratio = "aspect-[3/2]", sizes = "(min-width:1024px) 1200px, 100vw", className = "" }: { slot: string; ratio?: string; sizes?: string; className?: string }) {
  if (!(await getMedia(slot))) return null;
  return (
    <div className={`relative w-full overflow-hidden ${ratio} ${className}`}>
      <Media slot={slot} sizes={sizes} />
    </div>
  );
}

/** Hero ground: the slot's photograph under a scrim when present, otherwise plain black. Text always sits on a readable surface. */
export async function HeroGround({ slot }: { slot: string }) {
  if (!(await getMedia(slot))) return null;
  return (
    <>
      <div aria-hidden className="absolute inset-0 -z-10"><Media slot={slot} sizes="100vw" priority /></div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/55 to-black/30" />
    </>
  );
}
