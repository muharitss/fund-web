import type { NextConfig } from "next";
import { buildCloudinaryRemotePatterns } from "./src/lib/cloudinary/transform";
import { buildSecurityHeaders } from "./src/lib/security/headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Headroom untuk 5 foto LPJ x 3 MB plus overhead multipart.
      bodySizeLimit: "18mb",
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
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
