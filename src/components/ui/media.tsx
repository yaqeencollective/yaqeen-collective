import { getMedia } from "@/lib/content";
import { SmartImage } from "./smart-image";
import { Placeholder } from "./placeholder";

/**
 * Renders the founder-uploaded asset for a media slot (see lib/content/slots.ts),
 * or the branded placeholder. Fills its (relative) parent.
 */
export async function Media({
  slot,
  fallbackSrc,
  alt = "",
  sizes = "100vw",
  priority = false,
  variant = "tile",
  className = "object-cover",
}: {
  slot: string;
  /** Used when the slot is empty (e.g. the collection's first product photo). */
  fallbackSrc?: string | null;
  alt?: string;
  sizes?: string;
  priority?: boolean;
  variant?: "hero" | "tile" | "product";
  className?: string;
}) {
  const asset = await getMedia(slot);

  if (asset?.kind === "video") {
    const poster = (await getMedia(`${slot.replace(/\.video$/, "")}.poster`))?.url;
    return (
      <>
        <Placeholder variant="hero" />
        <video
          className={`absolute inset-0 h-full w-full ${className}`}
          src={asset.url}
          poster={poster}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
        />
      </>
    );
  }

  const src = asset?.url ?? fallbackSrc;
  if (!src) return <Placeholder variant={variant} />;
  return (
    <SmartImage
      src={src}
      alt={asset?.alt ?? alt}
      fill
      sizes={sizes}
      priority={priority}
      fallback={variant === "hero" ? "tile" : variant}
      className={className}
    />
  );
}
