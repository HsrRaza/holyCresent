import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: process.env.WORKER_BUILD === "1" ? "standalone" : undefined,
  experimental: { cpus: 2 },
  async rewrites() {
    const origin = process.env.API_ORIGIN;
    return origin ? [{ source: "/api/:path*", destination: origin + "/api/:path*" }] : [];
  },
  transpilePackages: ["@hces/shared"],
};

export default nextConfig;
