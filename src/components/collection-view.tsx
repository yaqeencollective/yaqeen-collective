"use client";

import { useEffect } from "react";
import { track } from "./analytics";

/** Records that a collection was viewed (consent-gated inside `track`; renders nothing). */
export function CollectionView({ handle }: { handle: string }) {
  useEffect(() => { track("collection_view", { handle }); }, [handle]);
  return null;
}
