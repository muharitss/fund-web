import type { NextConfig } from "next";
import { buildCloudinaryRemotePatterns } from "./src/lib/cloudinary/transform";
import { buildSecurityHeaders } from "./src/lib/security/headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "15mb",
    },
  },
  images: {
    remotePatterns: buildCloudinaryRemotePatterns(
      process.env.CLOUDINARY_CLOUD_NAME,
    ),
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: buildSecurityHeaders(process.env.NODE_ENV === "production"),
      },
    ];
  },
};

export default nextConfig;
