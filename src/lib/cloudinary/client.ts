import "server-only";
import { createHash } from "node:crypto";
import { isCloudinaryConfigured } from "@/config/env";

export { isCloudinaryConfigured };

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export function getCloudinaryConfig(
  raw: Record<string, string | undefined> = process.env,
): CloudinaryConfig | null {
  if (!isCloudinaryConfigured(raw)) {
    return null;
  }
  return {
    cloudName: raw.CLOUDINARY_CLOUD_NAME!.trim(),
    apiKey: raw.CLOUDINARY_API_KEY!.trim(),
    apiSecret: raw.CLOUDINARY_API_SECRET!.trim(),
  };
}

export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string,
): string {
  const toSign = Object.entries(params)
    .filter(([, val]) => val !== "" && val !== undefined && val !== null)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => `${key}=${val}`)
    .join("&");

  return createHash("sha1").update(`${toSign}${apiSecret}`).digest("hex");
}
