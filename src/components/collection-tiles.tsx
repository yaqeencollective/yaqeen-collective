import Link from "next/link";
import { Media } from "@/components/ui/media";
import { IconArrow } from "@/components/ui/icons";

export type CollectionRow = { handle: string; title: string; blurb?: string; media?: string; count: number; fallback: string | null };
export type TileVariant = "grid" | "editorial" | "index";

/** The supplied posters are square with the frame and calligraphy baked in, so every tile is 1:1: never cropped.
 *  `side` (desktop only) turns a tile into a row beside the lead piece; the picture stays large and visible. */
function Tile({ c, sizes, side = false, priority = false }: { c: CollectionRow; sizes: string; side?: boolean; priority?: boolean }) {
  return (
    <Link href={`/collections/${c.handle}`} className={`group block ${side ? "lg:flex lg:items-center lg:gap-7 lg:border-t lg:border-line lg:pt-6" : ""}`}>
      <div className={`relative aspect-square overflow-hidden bg-obsidian ${side ? "lg:w-[min(14vw,200px)] lg:shrink-0" : ""}`}>
        <div className="zoom absolute inset-0">
          <Media slot={c.media} fallbackSrc={c.fallback} alt={`${c.title} collection`} sizes={sizes} priority={priority} />
        </div>
      </div>
      <div className={`mt-3.5 flex items-baseline justify-between gap-3 ${side ? "lg:mt-0 lg:flex-1 lg:items-center" : ""}`}>
        <div className="min-w-0">
          <h3 className={`text-row font-medium leading-tight tracking-[-0.014em] text-white md:text-[1.1875rem] lg:text-[1.375rem] ${side ? "lg:text-[1.5rem] lg:tracking-[-0.018em]" : ""}`}>{c.title}</h3>
          {c.blurb && <p className="mt-1 text-meta leading-snug text-silver">{c.blurb}</p>}
        </div>
        <span className="flex shrink-0 items-center gap-2 text-ash">
          <span className="tabular text-meta">{c.count}</span>
          <IconArrow size={18} className="text-white transition-transform duration-[var(--dur-panel-sm)] ease-[var(--ease-out)] group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}

/** Image-led editorial layout (chosen after a rendered comparison with the typographic index, Step 8).
 *  Phone: a 2 x 2 of uncropped squares, so everything sold is visible at once with no hover or swipe.
 *  Desktop: the lead collection at scale beside the others as large-picture rows, so the page has a point of emphasis. */
function Editorial({ rows }: { rows: CollectionRow[] }) {
  const [lead, ...rest] = rows;
  if (!lead) return null;
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-5 lg:grid-cols-12 lg:gap-x-10 lg:gap-y-0">
      <li className="depth-a min-w-0 lg:col-span-6 lg:row-span-3">
        <Tile c={lead} sizes="(min-width:1024px) 50vw, 50vw" priority />
      </li>
      {rest.map((c) => (
        <li key={c.handle} className="depth-b min-w-0 lg:col-span-6 lg:py-0 lg:[&:not(:last-child)]:pb-6">
          <Tile c={c} side sizes="(min-width:1024px) 200px, 50vw" />
        </li>
      ))}
    </ul>
  );
}

/** Plain even grid of uncropped squares (the phone-first baseline). */
function Grid({ rows }: { rows: CollectionRow[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-5 lg:grid-cols-4">
      {rows.map((c, i) => (
        <li key={c.handle} className="min-w-0"><Tile c={c} sizes="(min-width:1024px) 25vw, 50vw" priority={i < 2} /></li>
      ))}
    </ul>
  );
}

/** Approach A: typographic index. The picture is always visible (thumbnail on phones, sticky preview on desktop):
 *  nothing essential waits behind hover. */
function Index({ rows }: { rows: CollectionRow[] }) {
  return (
    <ul className="border-t border-line">
      {rows.map((c) => (
        <li key={c.handle} className="border-b border-line">
          <Link href={`/collections/${c.handle}`} className="group grid grid-cols-[72px_1fr_auto] items-center gap-5 py-4 md:grid-cols-[120px_1fr_auto] md:gap-8 md:py-5">
            <span className="relative block aspect-square overflow-hidden bg-obsidian">
              <span className="zoom absolute inset-0"><Media slot={c.media} fallbackSrc={c.fallback} alt="" sizes="120px" /></span>
            </span>
            <span className="min-w-0">
              <span className="t-title block transition-transform duration-[var(--dur-panel-sm)] ease-[var(--ease-out)] group-hover:translate-x-1.5">{c.title}</span>
              {c.blurb && <span className="mt-1 block text-meta text-silver">{c.blurb}</span>}
            </span>
            <span className="flex items-center gap-3 text-ash"><span className="tabular text-meta">{c.count}</span><IconArrow size={20} className="text-white" /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function CollectionTiles({ rows, variant }: { rows: CollectionRow[]; variant: TileVariant }) {
  return variant === "index" ? <Index rows={rows} /> : variant === "editorial" ? <Editorial rows={rows} /> : <Grid rows={rows} />;
}
