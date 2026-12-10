import { NextResponse, type NextRequest } from "next/server";
import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { PHAM_VI_SHEETS, urlUyQuyen } from "@/lib/google/oauth";
import { batDauLuong } from "@/lib/google/luong";
import { chuanBiKetNoi } from "@/lib/services/dong-bo-sheet";
import { thongDiepLoi } from "@/lib/loi";

export async function GET(req: NextRequest) {
  const p = await layPhienTruong();
  if (!p) return NextResponse.redirect(new URL("/dang-nhap", req.url));
  try {
    const email = await chuanBiKetNoi(p);
    return batDauLuong(req, (state, redirectUri) => urlUyQuyen({ redirectUri, state, phamVi: PHAM_VI_SHEETS, email, offline: true }),
      "/api/google/sheets/ve", { u: p.nguoiDung.id, t: p.truong.id, ve: "/quan-tri/google-sheets" });
  } catch (e) {
    return NextResponse.redirect(new URL(`/quan-tri/google-sheets?loi=${encodeURIComponent(thongDiepLoi(e))}`, req.url));
  }
}
