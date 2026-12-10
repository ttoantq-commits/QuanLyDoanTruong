import { NextResponse, type NextRequest } from "next/server";
import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { googleBat } from "@/lib/auth/google";
import { PHAM_VI_XAC_MINH, urlUyQuyen } from "@/lib/google/oauth";
import { batDauLuong, duongAnToan } from "@/lib/google/luong";
import { emailGoogleCuaToi } from "@/lib/services/dong-bo-sheet";

export async function GET(req: NextRequest) {
  const p = await layPhienTruong();
  if (!p) return NextResponse.redirect(new URL("/dang-nhap", req.url));
  if (!googleBat()) return NextResponse.redirect(new URL("/bo-sung-email?loi=" + encodeURIComponent("Hệ thống chưa cấu hình Google."), req.url));
  const e = await emailGoogleCuaToi(p);
  if (!e) return NextResponse.redirect(new URL("/bo-sung-email", req.url));
  const ve = duongAnToan(req.nextUrl.searchParams.get("ve"), "/tong-quan");
  return batDauLuong(req, (state, redirectUri) => urlUyQuyen({ redirectUri, state, phamVi: PHAM_VI_XAC_MINH, email: e.email }),
    "/api/google/xac-minh/ve", { u: p.nguoiDung.id, t: p.truong.id, ve });
}
