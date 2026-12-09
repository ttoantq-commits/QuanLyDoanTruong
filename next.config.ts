import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ứng dụng phụ thuộc phiên đăng nhập nên mọi trang đều động; không bật cacheComponents.
  // Docker đặt BUILD_STANDALONE=1 để đóng gói gọn; chạy thường trên máy (npm start) thì không cần.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  poweredByHeader: false,
  agentRules: false,
  experimental: {
    // Tải file Excel học sinh (Vercel giới hạn thân yêu cầu ~4,5 MB)
    serverActions: { bodySizeLimit: "4mb" },
  },
  serverExternalPackages: ["@node-rs/argon2"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
