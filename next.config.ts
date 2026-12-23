import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
