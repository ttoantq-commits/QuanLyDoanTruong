// Tiện ích chung cho các route OAuth: state ký HMAC gắn với người dùng + trường, sống 10 phút.
import { NextResponse, type NextRequest } from "next/server";
import { isIP } from "node:net";
import { ky, moKy, taoState } from "@/lib/auth/google";

export const COOKIE_G2 = "qldt_g2_state";
type State = { s: string; u: string; t: string; ve: string };

export function batDauLuong(req: NextRequest, url: (state: string, redirectUri: string) => string, duong: string, v: { u: string; t: string; ve: string }) {
  const s = taoState();
  const res = NextResponse.redirect(url(s, new URL(duong, req.nextUrl.origin).toString()));
  res.cookies.set(COOKIE_G2, ky({ s, ...v }, 600), { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", path: "/", maxAge: 600 });
  return res;
}

/** Kiểm tra state trả về từ Google khớp cookie và đúng người dùng / trường đang đăng nhập. */
export function kiemTraState(req: NextRequest, u: string, t: string): State | null {
  const st = moKy<State>(req.cookies.get(COOKIE_G2)?.value);
  const q = req.nextUrl.searchParams;
  if (!st || st.s !== q.get("state") || st.u !== u || st.t !== t) return null;
  return st;
}

export const veTrang = (req: NextRequest, duong: string) => {
  const res = NextResponse.redirect(new URL(duong, req.url));
  res.cookies.delete(COOKIE_G2);
  return res;
};
export const duongAnToan = (s: string | null | undefined, macDinh: string) => (s && /^\/[a-z0-9\-/]*$/.test(s) ? s : macDinh);
export const ipCua = (req: NextRequest) => { const x = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null; return x && isIP(x) ? x : null; };
