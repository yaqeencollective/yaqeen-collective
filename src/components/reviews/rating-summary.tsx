import { barPercent, type Stats } from "@/lib/review-stats";
import { Stars } from "./stars";

/** Average, genuine count and the 5-to-1 distribution. Renders nothing without reviews: no unsupported rating. */
export function RatingSummary({ stats, noun = "customer reviews" }: { stats: Stats; noun?: string }) {
  if (!stats.count || stats.average === null) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
      <div>
        <p className="t-display tabular !leading-none text-white">{stats.average.toFixed(1)}</p>
        <div className="mt-3"><Stars n={stats.average} size={16} label={`Average ${stats.average.toFixed(1)} out of 5 stars`} /></div>
        <p className="t-small mt-2">{stats.count} {stats.count === 1 ? noun.replace(/s$/, "") : noun}</p>
      </div>
      <ul className="w-full max-w-sm flex-1 space-y-2" aria-label="Rating breakdown">
        {([5, 4, 3, 2, 1] as const).map((star) => (
          <li key={star} className="flex items-center gap-3 text-meta text-silver">
            <span className="tabular w-12 shrink-0 whitespace-nowrap">{star} star</span>
            <span className="h-px flex-1 bg-line" aria-hidden><span className="block h-px bg-gold" style={{ width: `${barPercent(stats, star)}%` }} /></span>
            <span className="tabular w-6 shrink-0 text-right">{stats.distribution[star]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
