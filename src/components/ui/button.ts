type Variant = "primary" | "outline" | "ghost" | "glass" | "onLight";
type Size = "sm" | "md" | "lg";

const common =
  "inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap tracking-[-0.011em] " +
  "transition-[transform,background-color,color,opacity,border-color] duration-[var(--dur-hover)] ease-[var(--ease-standard)] " +
  "active:scale-[0.98] active:duration-[var(--dur-press)] disabled:pointer-events-none disabled:opacity-40";

const variants: Record<Variant, string> = {
  /** White pill, black text — the one primary action on any screen. */
  primary: "bg-white text-black hover:bg-white/90 active:bg-[#c9c9cd]",
  /** Hairline pill for secondary actions. */
  outline: "border border-white/30 text-white hover:border-white hover:bg-white/5",
  ghost: "text-white hover:bg-white/10",
  /** Over photography / video. */
  glass: "glass text-white hover:bg-white/20",
  onLight: "bg-black text-white hover:bg-black/80",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-[13px]",
  md: "h-12 px-7 text-[15px]",
  lg: "h-[52px] px-8 text-[16px]",
};

export function btn(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `${common} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
}
