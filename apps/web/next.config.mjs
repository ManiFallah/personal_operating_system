import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: fileURLToPath(new URL('../../', import.meta.url)),
  transpilePackages: ["@personal-os/shared"],
  distDir: process.env.NEXT_BUILD_DIR || ".next",

  // Development-only asset origins. Add a LAN host with NEXT_ALLOWED_DEV_ORIGINS.
  allowedDevOrigins: ["localhost", ...(process.env.NEXT_ALLOWED_DEV_ORIGINS || "").split(",")].map((value) => value.trim()).filter(Boolean),

  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination:
          (process.env.API_INTERNAL_URL || "http://127.0.0.1:4000") +
          "/api/v1/:path*",
      },
    ];
  },
};

export default nextConfig;
