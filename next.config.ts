import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: '/auctions', destination: '/drops', permanent: true },
      { source: '/sale', destination: '/category/sale', permanent: true },
      { source: '/nearby', destination: '/market', permanent: true },
    ];
  },
  /* config options here */
  serverExternalPackages: ['@ffmpeg-installer/ffmpeg', 'pg'],
  outputFileTracingIncludes: {'/api/ai/reel':['./node_modules/@ffmpeg-installer/**/*'], '/api/merchant/launch/items':['./node_modules/@ffmpeg-installer/**/*']},
  cacheComponents: true,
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
