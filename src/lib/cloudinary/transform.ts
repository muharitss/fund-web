import type { NextConfig } from "next";
import { isPrivateCloudinaryAsset } from "./folders";

export const ALLOWED_IMAGE_WIDTHS = [
  160, 320, 480, 640, 800, 1080, 1200,
] as const;

export type AllowedImageWidth = (typeof ALLOWED_IMAGE_WIDTHS)[number];

export function snapCloudinaryWidth(requested?: number): AllowedImageWidth {
  if (!requested || !Number.isFinite(requested) || requested <= 0) {
    return 800;
  }
  for (const width of ALLOWED_IMAGE_WIDTHS) {
    if (requested <= width) {
      return width;
    }
  }
  return 1200;
}

export function assertNotPrivatePublicUrl(publicIdOrUrl: string): void {
  if (isPrivateCloudinaryAsset(publicIdOrUrl)) {
    throw new Error(
      "Aset privat tidak boleh diakses melalui URL publik Cloudinary.",
    );
  }
}

export function buildOptimizedCloudinaryUrl(
  url: string,
  options: { width?: number } = {},
): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;

  if (isPrivateCloudinaryAsset(trimmed)) {
    return "/images/placeholder-cover.svg";
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return trimmed;
  }

  if (parsed.protocol !== "https:" || parsed.hostname !== "res.cloudinary.com") {
    return trimmed;
  }

  const uploadMarker = "/image/upload/";
  const markerIndex = parsed.pathname.indexOf(uploadMarker);
  if (markerIndex === -1) {
    return trimmed;
  }

  const prefix = parsed.pathname.slice(0, markerIndex + uploadMarker.length);
  const rest = parsed.pathname.slice(markerIndex + uploadMarker.length);
  if (!rest) return trimmed;

  const firstSegment = rest.split("/")[0] ?? "";
  if (firstSegment.includes("f_auto") || firstSegment.includes("q_auto")) {
    return trimmed;
  }

  const width = snapCloudinaryWidth(options.width);
  const transform = `f_auto,q_auto,c_limit,w_${width}`;
  parsed.pathname = `${prefix}${transform}/${rest}`;
  return parsed.toString();
}

export function buildCloudinaryRemotePatterns(
  cloudName?: string,
): NonNullable<NextConfig["images"]>["remotePatterns"] {
  const normalizedCloud = cloudName?.trim();
  return [
    {
      protocol: "https",
      hostname: "res.cloudinary.com",
      pathname: normalizedCloud
        ? `/${normalizedCloud}/image/upload/**`
        : "/*/image/upload/**",
    },
  ];
}
