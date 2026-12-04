import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Our <Image> instances use the default quality (75). Next 16 requires the
    // allowlist to be explicit.
    qualities: [75],
    // Uploads are immutable (unique timestamp+hex filenames), so the optimized
    // variants can be cached for a long time — cuts repeat re-optimization.
    minimumCacheTTL: 2_678_400, // 31 days
    // Source images are our own ≤8MB uploads; cap the optimizer's source fetch
    // to protect the small (2GB) server from oversized inputs.
    maximumResponseBody: 12_000_000, // ~12MB
  },
  // 好奇游戏厅(arcade) 作为独立进程跑在 127.0.0.1:3002 (basePath=/arcade)。
  // 这条加性反代把 /arcade 及其子路径透传过去，foodie 自身路由完全不受影响。
  async rewrites() {
    return [
      { source: "/arcade", destination: "http://127.0.0.1:3002/arcade" },
      { source: "/arcade/:path*", destination: "http://127.0.0.1:3002/arcade/:path*" },
    ];
  },
};

export default nextConfig;
