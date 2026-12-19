"use client";

import { useEffect } from "react";
import { useBag } from "@/context/bag-context";

/** The order is paid — empty the bag so it isn't offered again. */
export function ClearBag() {
  const { dispatch } = useBag();
  useEffect(() => {
    dispatch({ type: "CLEAR" });
    dispatch({ type: "CLOSE" });
  }, [dispatch]);
  return null;
}
