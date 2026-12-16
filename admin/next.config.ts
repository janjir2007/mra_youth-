import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page loads its data in the browser with the admin's token.
  // E2E tests build into their own folder so they never touch the dev build.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
};

export default nextConfig;
