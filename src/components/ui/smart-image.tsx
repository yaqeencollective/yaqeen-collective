"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { Placeholder } from "./placeholder";

/**
 * next/image that degrades to the branded placeholder if the source is
 * missing or fails to load — a photo can never leave a broken box on the page.
 */
export function SmartImage({
  src,
  alt,
  fallback = "product",
  ...rest
}: Omit<ImageProps, "src"> & { src?: string | null; fallback?: "tile" | "product" }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <Placeholder variant={fallback} />;
  return <Image src={src} alt={alt} onError={() => setFailed(true)} {...rest} />;
}
