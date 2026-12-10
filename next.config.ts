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
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          // Chính sách nội dung ở chế độ chỉ báo cáo (không chặn) để theo dõi trước khi bật thật, tránh làm hỏng giao diện.
          {
            key: "Content-Security-Policy-Report-Only",
            value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://accounts.google.com; object-src 'none'",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
