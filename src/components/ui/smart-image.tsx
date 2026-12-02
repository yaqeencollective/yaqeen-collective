"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { Placeholder } from "./placeholder";

/**
 * next/image (AVIF/WebP, responsive widths) that degrades to the placeholder if the
 * source is missing or fails to load — a photo can never leave a broken box on the page.
 */
export function SmartImage({ src, alt, ...rest }: Omit<ImageProps, "src"> & { src?: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <Placeholder variant="tile" />;
  return <Image src={src} alt={alt} onError={() => setFailed(true)} {...rest} />;
}
