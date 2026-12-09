// Xác định chuỗi kết nối CSDL từ biến môi trường. Hỗ trợ 3 cách chạy:
//  - Máy Windows / Docker: DATABASE_ADMIN_URL (quản trị) + QLDT_APP_PASSWORD (+ DATABASE_URL của qldt_app)
//  - Vercel + Neon: chỉ cần DATABASE_URL (pooled) và DATABASE_URL_UNPOOLED do Neon tự thêm.
// Ứng dụng LUÔN kết nối bằng vai trò qldt_app (không có BYPASSRLS) để Row-Level Security có hiệu lực.
import { createHash } from "node:crypto";

export function urlQuanTri(): string {
  const u = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!u) throw new Error("Thiếu biến môi trường DATABASE_ADMIN_URL (hoặc DATABASE_URL)");
  return u;
}

/** Mật khẩu của qldt_app: lấy QLDT_APP_PASSWORD nếu có, nếu không thì suy ra cố định từ mật khẩu quản trị. */
export function matKhauApp(): string {
  if (process.env.QLDT_APP_PASSWORD) return process.env.QLDT_APP_PASSWORD;
  const goc = new URL(urlQuanTri());
  return "Qa1-" + createHash("sha256").update("qldt_app:" + decodeURIComponent(goc.password)).digest("hex").slice(0, 40);
}

/** Kết nối của ứng dụng: cùng máy chủ với DATABASE_URL (pooled nếu có) nhưng đăng nhập bằng qldt_app. */
export function urlUngDung(): string {
  if (process.env.APP_DATABASE_URL) return process.env.APP_DATABASE_URL;
  const u = new URL(process.env.DATABASE_URL || urlQuanTri());
  u.username = "qldt_app";
  u.password = matKhauApp();
  return u.toString();
}
