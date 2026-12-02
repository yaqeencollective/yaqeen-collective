/**
 * Stand-in for any photograph or video that hasn't been uploaded yet.
 * Deliberately quiet: a dark surface with the faintest top light. No text, no ornament —
 * it reads as considered negative space, and is replaced the moment a slot is filled.
 */
export function Placeholder({ variant = "tile", className = "" }: { variant?: "hero" | "tile"; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 ${className}`}
      style={{
        background:
          variant === "hero"
            ? "radial-gradient(120% 80% at 70% 0%, #1b1b1b 0%, #0b0b0b 45%, #000 100%)"
            : "radial-gradient(100% 70% at 50% 0%, #1a1a1a 0%, #0d0d0d 60%, #090909 100%)",
      }}
    />
  );
}
