import { GiuGiua } from "@/components/giu-giua";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DangKySW } from "@/components/dang-ky-sw";

export const metadata: Metadata = {
  title: { default: "Thi đua Đoàn trường", template: "%s · Thi đua Đoàn trường" },
  description: "Quản lý chấm điểm, xếp hạng thi đua lớp của Đoàn trường",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Thi đua", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Chặn iPhone tự phóng to khi chạm vào ô nhập (iOS vẫn cho người dùng tự phóng to bằng hai ngón tay).
  maximumScale: 1,
  themeColor: "#1d4ed8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full">
        {children}
        <DangKySW />
        <GiuGiua />
      </body>
    </html>
  );
}
