import { IconStar } from "../ui/icons";

/** Gold stars: shown only for a real rating. `n` may be a decimal average (rounded for display). */
export function Stars({ n, size = 15, label }: { n: number; size?: number; label?: string }) {
  return (
    <span className="flex gap-0.5 text-gold" role="img" aria-label={label ?? `${n} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => <IconStar key={i} size={size} className={i < Math.round(n) ? "" : "opacity-25"} />)}
    </span>
  );
}
