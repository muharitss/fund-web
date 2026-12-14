"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { isPrivateCloudinaryAsset } from "@/lib/cloudinary/folders";
import { buildOptimizedCloudinaryUrl } from "@/lib/cloudinary/transform";

const FALLBACK_IMAGE_SRC = "/images/placeholder-cover.svg";

function isAllowedOptimizedSrc(src: string): boolean {
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  if (isPrivateCloudinaryAsset(src)) return false;
  try {
    const parsed = new URL(src);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "res.cloudinary.com" &&
      parsed.pathname.includes("/image/upload/")
    );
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
  width,
  ...props
}: SafeImageProps) {
  const numericWidth =
    typeof width === "number"
      ? width
      : typeof width === "string"
        ? Number.parseInt(width, 10)
        : undefined;
  const trimmedSrc = src?.trim() ?? "";
  const rawSrc =
    trimmedSrc.length > 0 && !trimmedSrc.startsWith("//")
      ? trimmedSrc
      : fallbackSrc;
  const initialSrc =
    rawSrc === fallbackSrc
      ? fallbackSrc
      : buildOptimizedCloudinaryUrl(rawSrc, {
          width: Number.isFinite(numericWidth) ? numericWidth : undefined,
        });
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgSrc = failedSrc === initialSrc ? fallbackSrc : initialSrc;

  const shouldDisableOptimization =
    unoptimized ?? !isAllowedOptimizedSrc(imgSrc);

  return (
    <Image
      {...props}
      width={width}
      src={imgSrc}
      alt={alt}
      unoptimized={shouldDisableOptimization}
      onError={() => {
        if (imgSrc !== fallbackSrc) {
          setFailedSrc(initialSrc);
        }
      }}
    />
  );
}
