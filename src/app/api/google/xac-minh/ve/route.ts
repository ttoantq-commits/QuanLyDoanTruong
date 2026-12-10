import type { NextRequest } from "next/server";
import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { doiMa } from "@/lib/google/oauth";
import { ipCua, kiemTraState, veTrang } from "@/lib/google/luong";
import { xacMinhEmail } from "@/lib/services/dong-bo-sheet";
import { thongDiepLoi } from "@/lib/loi";

export async function GET(req: NextRequest) {
  const p = await layPhienTruong();
  if (!p) return veTrang(req, "/dang-nhap");
  const loi = (s: string) => veTrang(req, `/bo-sung-email?loi=${encodeURIComponent(s)}`);
  const st = kiemTraState(req, p.nguoiDung.id, p.truong.id);
  if (req.nextUrl.searchParams.get("error")) return loi("Bạn đã hủy xác minh với Google.");
  if (!st || !req.nextUrl.searchParams.get("code")) return loi("Phiên xác minh đã hết hạn. Vui lòng thử lại.");
  try {
    const g = await doiMa(req.nextUrl.searchParams.get("code")!, new URL("/api/google/xac-minh/ve", req.nextUrl.origin).toString());
    await xacMinhEmail(p, g, ipCua(req));
    return veTrang(req, `${st.ve}${st.ve.includes("?") ? "&" : "?"}tb=${encodeURIComponent("Đã xác minh email Google " + g.email)}`);
  } catch (e) {
    return loi(thongDiepLoi(e));
  }
}
