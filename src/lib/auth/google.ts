// Đăng nhập Google (OAuth 2.0 / OpenID Connect, luồng "authorization code" chạy ở máy chủ).
// Chỉ bật khi có GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET trong biến môi trường.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const googleBat = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const COOKIE_STATE = "qldt_g_state";
export const COOKIE_CHO = "qldt_g_cho"; // thông tin Google chờ đăng ký trường (ký HMAC, 20 phút)

function khoa() {
  return createHmac("sha256", "qldt-google").update(process.env.GOOGLE_CLIENT_SECRET ?? "").digest();
}
export function ky(du: object, giay: number): string {
  const s = Buffer.from(JSON.stringify({ ...du, het: Date.now() + giay * 1000 })).toString("base64url");
  return `${s}.${createHmac("sha256", khoa()).update(s).digest("base64url")}`;
}
export function moKy<T>(gt: string | undefined): T | null {
  if (!gt) return null;
  const [s, chuKy] = gt.split(".");
  if (!s || !chuKy) return null;
  const dung = createHmac("sha256", khoa()).update(s).digest();
  const nhan = Buffer.from(chuKy, "base64url");
  if (nhan.length !== dung.length || !timingSafeEqual(nhan, dung)) return null;
  const v = JSON.parse(Buffer.from(s, "base64url").toString()) as T & { het: number };
  return v.het > Date.now() ? v : null;
}

export const taoState = () => randomBytes(16).toString("base64url");

export function urlDangNhap(redirectUri: string, state: string) {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code",
    scope: "openid email profile", state, prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export type NguoiGoogle = { sub: string; email: string; emailDaXacMinh: boolean; hoTen: string };

/** Đổi mã lấy id_token. id_token nhận trực tiếp từ Google qua HTTPS nên đọc phần nội dung là đủ (theo hướng dẫn OIDC của Google). */
export async function layNguoiGoogle(code: string, redirectUri: string): Promise<NguoiGoogle> {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri, grant_type: "authorization_code",
    }),
  });
  if (!r.ok) throw new Error(`Google token ${r.status}`);
  const j = (await r.json()) as { id_token?: string };
  const p = JSON.parse(Buffer.from(String(j.id_token).split(".")[1], "base64url").toString()) as {
    sub: string; email?: string; email_verified?: boolean; name?: string; aud: string; iss: string; exp: number;
  };
  if (p.aud !== process.env.GOOGLE_CLIENT_ID || !["accounts.google.com", "https://accounts.google.com"].includes(p.iss) || p.exp * 1000 < Date.now())
    throw new Error("id_token không hợp lệ");
  if (!p.email) throw new Error("Google không trả email");
  return { sub: p.sub, email: p.email, emailDaXacMinh: !!p.email_verified, hoTen: p.name ?? p.email.split("@")[0] };
}
