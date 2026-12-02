/**
 * Branded stand-in for any photograph/video not yet uploaded.
 * A softly lit mihrab arch over a faint geometric lattice — deliberately
 * text-free so it reads as design, not as "missing content".
 */
const ARCH = "M8 140V64C8 34 32 14 50 1C68 14 92 34 92 64V140";

function Arch({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMax meet" className={`absolute ${className}`} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="arch-stroke" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c5ac80" stopOpacity="0.7" />
          <stop offset="1" stopColor="#c5ac80" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="arch-fill" cx="50%" cy="0%" r="100%">
          <stop offset="0" stopColor="#c5ac80" stopOpacity="0.28" />
          <stop offset="0.7" stopColor="#c5ac80" stopOpacity="0.03" />
          <stop offset="1" stopColor="#c5ac80" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={ARCH + "Z"} fill="url(#arch-fill)" />
      <path d={ARCH} stroke="url(#arch-stroke)" strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
      <g transform="translate(50 140) scale(0.86) translate(-50 -140)">
        <path d={ARCH} stroke="url(#arch-stroke)" strokeWidth="0.35" strokeOpacity="0.6" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}

export function Placeholder({
  variant = "tile",
  className = "",
}: {
  variant?: "hero" | "tile" | "product";
  className?: string;
}) {
  const hero = variant === "hero";
  return (
    <div aria-hidden="true" className={`absolute inset-0 overflow-hidden ${hero ? "bg-black" : "bg-charcoal"} ${className}`}>
      <div
        className={`absolute rounded-full ${hero ? "animate-drift-a -left-[10%] top-[-15%] h-[90%] w-[90%] opacity-70 lg:left-[30%]" : "left-[10%] top-[-25%] h-[85%] w-[85%] opacity-60"}`}
        style={{ background: "radial-gradient(closest-side, rgba(197,172,128,0.2), transparent)" }}
      />
      {hero && (
        <div
          className="animate-drift-b absolute -bottom-[35%] -right-[20%] h-[80%] w-[80%] rounded-full opacity-40"
          style={{ background: "radial-gradient(closest-side, rgba(255,255,255,0.08), transparent)" }}
        />
      )}
      <div className="lattice absolute inset-0 opacity-[0.05] [mask-image:radial-gradient(70%_65%_at_50%_30%,#000,transparent)]" />
      <Arch
        className={
          hero
            ? "inset-x-[8%] bottom-0 top-[12%] h-[88%] w-[84%] lg:inset-x-auto lg:bottom-0 lg:right-[6%] lg:top-[8%] lg:h-[92%] lg:w-[46%]"
            : variant === "product"
              ? "inset-x-[18%] bottom-0 top-[14%] h-[86%] w-[64%]"
              : "inset-x-[12%] bottom-0 top-[10%] h-[90%] w-[76%]"
        }
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
    </div>
  );
}
