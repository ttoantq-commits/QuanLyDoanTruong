import { NextResponse, type NextRequest } from "next/server";
import { isIP } from "node:net";
import { COOKIE_CHO, COOKIE_STATE, googleBat, ky, layNguoiGoogle } from "@/lib/auth/google";
import { dangNhapGoogle } from "@/lib/services/dang-ky";
import { dangNhapQthtGoogle } from "@/lib/services/xac-thuc";
import { CAU_HINH } from "@/lib/cau-hinh";
import { thongDiepLoi } from "@/lib/loi";

export async function GET(req: NextRequest) {
  const ve = (duong: string) => NextResponse.redirect(new URL(duong, req.url));
  const loi = (s: string) => ve(`/dang-nhap?loi=${encodeURIComponent(s)}`);
  if (!googleBat()) return ve("/dang-nhap");
  const q = req.nextUrl.searchParams;
  const state = req.cookies.get(COOKIE_STATE)?.value;
  if (q.get("error")) return loi("Bạn đã hủy đăng nhập Google.");
  if (!state || state !== q.get("state") || !q.get("code")) return loi("Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại.");
  const an = req.nextUrl.protocol === "https:";
  try {
    const g = await layNguoiGoogle(q.get("code")!, new URL("/api/google/ve", req.nextUrl.origin).toString());
    const ip0 = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const may = { ip: ip0 && isIP(ip0) ? ip0 : null, thietBi: req.headers.get("user-agent") };
    const qtht = await dangNhapQthtGoogle(g, may);
    const token = await dangNhapGoogle(g, may).catch((e) => { if (qtht) return null; throw e; });
    let res: NextResponse;
    if (qtht) {
      // Quản trị hệ thống: vào trang quản trị; nếu email cũng gắn tài khoản trường thì đăng nhập luôn cả trường
      res = ve(qtht.phaiDoiMk ? "/he-thong/doi-mat-khau" : "/he-thong");
      res.cookies.set(CAU_HINH.tenCookieQtht, qtht.token, { httpOnly: true, sameSite: "lax", secure: an, path: "/", maxAge: CAU_HINH.phienQtht.toiDaNgay * 86400 });
      if (token) res.cookies.set(CAU_HINH.tenCookie, token, { httpOnly: true, sameSite: "lax", secure: an, path: "/", maxAge: CAU_HINH.phien.toiDaNgay * 86400 });
    } else if (token) {
      res = ve("/tong-quan");
      res.cookies.set(CAU_HINH.tenCookie, token, { httpOnly: true, sameSite: "lax", secure: an, path: "/", maxAge: CAU_HINH.phien.toiDaNgay * 86400 });
    } else {
      if (!g.emailDaXacMinh) return loi("Email Google chưa được xác minh.");
      res = ve("/dang-ky?google=1");
      res.cookies.set(COOKIE_CHO, ky({ sub: g.sub, email: g.email, hoTen: g.hoTen }, 1200), { httpOnly: true, sameSite: "lax", secure: an, path: "/", maxAge: 1200 });
    }
    res.cookies.delete(COOKIE_STATE);
    return res;
  } catch (e) {
    return loi(e instanceof Error && /[À-ỹ]/.test(e.message) ? thongDiepLoi(e) : "Không đăng nhập được bằng Google. Vui lòng thử lại.");
  }
}
