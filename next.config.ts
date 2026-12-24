import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Old addresses, from before these screens were renamed.
  redirects: async () => [
    { source: '/alerts', destination: '/notifications', permanent: false },
    { source: '/locations', destination: '/warehouses', permanent: false },
  ],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
