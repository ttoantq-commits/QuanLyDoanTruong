import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_STATE, googleBat, taoState, urlDangNhap } from "@/lib/auth/google";

export async function GET(req: NextRequest) {
  if (!googleBat()) return NextResponse.redirect(new URL("/dang-nhap", req.url));
  const state = taoState();
  const res = NextResponse.redirect(urlDangNhap(new URL("/api/google/ve", req.nextUrl.origin).toString(), state));
  res.cookies.set(COOKIE_STATE, state, { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", path: "/", maxAge: 600 });
  return res;
}
