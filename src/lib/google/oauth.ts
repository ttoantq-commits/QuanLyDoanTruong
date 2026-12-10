// OAuth 2.0 Google cho từng trường: xác minh email (openid email) và kết nối Google Sheets (drive.file).
// Mọi lời gọi chạy ở máy chủ; token không bao giờ gửi xuống trình duyệt.
import { googleBat } from "@/lib/auth/google";
import { LoiNghiepVu } from "@/lib/loi";

export const PHAM_VI_XAC_MINH = "openid email";
export const PHAM_VI_SHEETS = "openid email https://www.googleapis.com/auth/drive.file";

export class LoiGoogle extends LoiNghiepVu {
  constructor(message: string, readonly ma: string, readonly thuHoi = false) { super(message); }
}

export function urlUyQuyen(v: { redirectUri: string; state: string; phamVi: string; email?: string; offline?: boolean }) {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: v.redirectUri, response_type: "code", scope: v.phamVi, state: v.state,
    prompt: v.offline ? "consent select_account" : "select_account", include_granted_scopes: "false",
  });
  if (v.offline) q.set("access_type", "offline");
  if (v.email) q.set("login_hint", v.email);
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

type IdToken = { sub: string; email?: string; email_verified?: boolean; aud: string; iss: string; exp: number };
export type KetQuaDoiMa = { sub: string; email: string; refreshToken: string | null; phamVi: string };

/** Đổi mã ủy quyền lấy token. Kiểm tra id_token (aud, iss, hạn, email đã xác minh). */
export async function doiMa(code: string, redirectUri: string): Promise<KetQuaDoiMa> {
  if (!googleBat()) throw new LoiGoogle("Hệ thống chưa cấu hình Google.", "CHUA_CAU_HINH");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: redirectUri, grant_type: "authorization_code" }),
  });
  if (!r.ok) throw new LoiGoogle("Google từ chối mã đăng nhập. Vui lòng thử lại.", `TOKEN_${r.status}`);
  const j = (await r.json()) as { id_token?: string; refresh_token?: string; scope?: string };
  const p = JSON.parse(Buffer.from(String(j.id_token).split(".")[1] ?? "", "base64url").toString() || "{}") as IdToken;
  if (p.aud !== process.env.GOOGLE_CLIENT_ID || !["accounts.google.com", "https://accounts.google.com"].includes(p.iss) || p.exp * 1000 < Date.now())
    throw new LoiGoogle("Phản hồi của Google không hợp lệ.", "ID_TOKEN");
  if (!p.email || !p.email_verified) throw new LoiGoogle("Tài khoản Google chưa có email đã xác minh.", "EMAIL");
  return { sub: p.sub, email: p.email.toLowerCase(), refreshToken: j.refresh_token ?? null, phamVi: j.scope ?? "" };
}

/** Lấy access token mới từ refresh token. Token bị thu hồi / hết hạn → LoiGoogle(thuHoi = true). */
export async function layAccessToken(refreshToken: string): Promise<string> {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ refresh_token: refreshToken, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, grant_type: "refresh_token" }),
  });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; error?: string };
  if (!r.ok || !j.access_token) {
    if (j.error === "invalid_grant" || j.error === "unauthorized_client")
      throw new LoiGoogle("Quyền truy cập Google đã hết hạn hoặc bị thu hồi. Cần kết nối lại.", "invalid_grant", true);
    throw new LoiGoogle(`Không lấy được quyền truy cập Google (mã ${r.status}).`, `REFRESH_${r.status}`);
  }
  return j.access_token;
}

export async function thuHoiToken(token: string): Promise<boolean> {
  const r = await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }),
  }).catch(() => null);
  return !!r?.ok;
}
