type Variant = "primary" | "glass" | "outline" | "gold" | "quiet";
type Size = "md" | "lg";

const common =
  "inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap " +
  "transition-[transform,background-color,color,opacity] duration-300 ease-[var(--ease-ios)] " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";

const variants: Record<Variant, string> = {
  primary: "bg-snow text-black hover:bg-white",
  gold: "bg-gold text-black hover:bg-[#d4bd96]",
  glass: "glass-light text-snow hover:bg-white/20",
  outline: "border border-line-strong text-snow hover:bg-white/8",
  quiet: "bg-raised text-snow hover:bg-lift",
};
const sizes: Record<Size, string> = {
  md: "h-11 px-6 text-sm",
  lg: "h-14 px-8 text-[0.9375rem]",
};

export function btn(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `${common} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
}
