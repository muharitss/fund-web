"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";

const FALLBACK_IMAGE_SRC = "/images/placeholder-cover.svg";

function isAllowedOptimizedSrc(src: string): boolean {
  if (src.startsWith("/")) return true;
  try {
    const parsed = new URL(src);
    return parsed.protocol === "https:" && parsed.hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}

export interface SafeImageProps extends Omit<ImageProps, "src" | "onError"> {
  src?: string | null;
  fallbackSrc?: string;
}

export function SafeImage({
  src,
  fallbackSrc = FALLBACK_IMAGE_SRC,
  alt,
  unoptimized,
  ...props
}: SafeImageProps) {
  const initialSrc = src && src.trim().length > 0 ? src.trim() : fallbackSrc;
  const [imgSrc, setImgSrc] = useState(initialSrc);

  const shouldDisableOptimization =
    unoptimized ?? !isAllowedOptimizedSrc(imgSrc);

  return (
    <Image
      {...props}
      src={imgSrc}
      alt={alt}
      unoptimized={shouldDisableOptimization}
      onError={() => {
        if (imgSrc !== fallbackSrc) {
          setImgSrc(fallbackSrc);
        }
      }}
    />
  );
}
