import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Phase 2+: configure allowed image remotePatterns and API proxy rewrites if needed.
};

export default nextConfig;
