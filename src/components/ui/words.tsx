/**
 * Masked typography. Each word rises from behind its own clip line (CSS only: the words are in the HTML from the first byte,
 * so nothing waits on JS). `Words` plays on load (hero, product title); `ScrollWords` is driven by scroll position
 * (a heading emerges as it enters the viewport, scrubbed by the scroll, reversible, never time-delayed).
 */
const mask = "inline-block overflow-hidden pb-[0.14em] align-bottom [margin-bottom:-0.14em]";

export function Words({ text, start = 0, step = 75, duration = "var(--dur-cine)" }: { text: string; start?: number; step?: number; duration?: string }) {
  return text.split(" ").map((w, i, all) => (
    <span key={i}>
      <span className={mask}>
        <span className="inline-block" style={{ animation: `word-in ${duration} var(--ease-cine) both`, animationDelay: `${start + i * step}ms` }}>
          {w}
        </span>
      </span>
      {i < all.length - 1 ? " " : ""}
    </span>
  ));
}

export function ScrollWords({ text }: { text: string }) {
  return text.split(" ").map((w, i, all) => (
    <span key={i}>
      <span className={`${mask} scroll-mask`}>
        <span className="scroll-word inline-block" style={{ "--i": i } as React.CSSProperties}>{w}</span>
      </span>
      {i < all.length - 1 ? " " : ""}
    </span>
  ));
}
