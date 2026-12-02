import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["unpdf", "bcryptjs"],
};

export default nextConfig;
