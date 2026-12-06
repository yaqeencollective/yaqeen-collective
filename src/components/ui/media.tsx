import { getMedia } from "@/lib/content";
import { SmartImage } from "./smart-image";
import { Placeholder } from "./placeholder";
import { HeroVideo } from "./hero-video";

const pos = (f?: { x: number; y: number }) => (f ? `${f.x}% ${f.y}%` : "50% 50%");

/**
 * Renders the founder-configured asset for a media slot (see lib/content/slots.ts),
 * or `fallbackSrc`, or the placeholder. Fills its (relative) parent.
 */
export async function Media({
  slot,
  fallbackSrc,
  alt = "",
  sizes = "100vw",
  priority = false,
  className = "object-cover",
}: {
  slot?: string;
  /** Used when the slot is empty (e.g. a product photo). */
  fallbackSrc?: string | null;
  alt?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const asset = slot ? await getMedia(slot) : null;

  if (asset?.kind === "video") {
    return (
      <HeroVideo
        src={asset.url}
        mobileSrc={asset.mobileUrl}
        webmSrc={asset.webmUrl}
        mobileWebmSrc={asset.mobileWebmUrl}
        src4k={asset.url4k}
        webm4kSrc={asset.webm4kUrl}
        poster={asset.poster}
        mobilePoster={asset.mobilePoster}
        position={pos(asset.focal)}
        mobilePosition={pos(asset.mobileFocal ?? asset.focal)}
        label={asset.alt}
      />
    );
  }

  const src = asset?.url ?? fallbackSrc;
  if (!src) return <Placeholder variant="tile" />;
  const label = asset?.preview ? <span className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-full bg-black/70 px-3 py-1.5 text-fine text-white backdrop-blur-sm">Concept preview</span> : null;
  const focal = asset?.focal;
  return (
    <>
      {asset?.mobileUrl ? (
        <>
          <SmartImage src={asset.mobileUrl} alt={asset.alt ?? alt} fill sizes="100vw" priority={priority} quality={85} className={`${className} md:hidden`} style={{ objectPosition: pos(asset.mobileFocal ?? focal) }} />
          <SmartImage src={src} alt={asset.alt ?? alt} fill sizes={sizes} priority={priority} quality={85} className={`${className} hidden md:block`} style={{ objectPosition: pos(focal) }} />
        </>
      ) : (
        <SmartImage src={src} alt={asset?.alt ?? alt} fill sizes={sizes} priority={priority} quality={85} className={className} style={{ objectPosition: pos(focal) }} />
      )}
      {label}
    </>
  );
}
