import { ViewTransition } from "react";

/**
 * Route continuity. Re-mounts on every navigation.
 *  - Browsers with View Transitions (Chromium 111+, Safari 18+): the empty trigger below makes every navigation a view
 *    transition, so the page cross-fades quickly (the header holds still: it has its own transition name) and any
 *    element named with <ViewTransition name="product-…"> (card photograph → product gallery) morphs between its two places.
 *  - Everything else: a short CSS fade (.route-in), identical in feel, no JS.
 * Neither path delays navigation or hides content behind script.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ViewTransition enter="route" exit="route" default="none">
        <span aria-hidden className="block h-0 w-0" />
      </ViewTransition>
      <div className="route-in">{children}</div>
    </>
  );
}
