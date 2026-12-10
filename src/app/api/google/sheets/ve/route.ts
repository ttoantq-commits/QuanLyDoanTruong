import type { NextRequest } from "next/server";
import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { doiMa } from "@/lib/google/oauth";
import { ipCua, kiemTraState, veTrang } from "@/lib/google/luong";
import { luuKetNoi } from "@/lib/services/dong-bo-sheet";
import { thongDiepLoi } from "@/lib/loi";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const p = await layPhienTruong();
  if (!p) return veTrang(req, "/dang-nhap");
  const ve = (k: "tb" | "loi", s: string) => veTrang(req, `/quan-tri/google-sheets?${k}=${encodeURIComponent(s)}`);
  const st = kiemTraState(req, p.nguoiDung.id, p.truong.id);
  if (req.nextUrl.searchParams.get("error")) return ve("loi", "Bạn đã từ chối cấp quyền trên Google. Chưa có gì được lưu.");
  if (!st || !req.nextUrl.searchParams.get("code")) return ve("loi", "Phiên kết nối đã hết hạn. Vui lòng thử lại.");
  try {
    const g = await doiMa(req.nextUrl.searchParams.get("code")!, new URL("/api/google/sheets/ve", req.nextUrl.origin).toString());
    return ve("tb", await luuKetNoi(p, g, ipCua(req)));
  } catch (e) {
    return ve("loi", thongDiepLoi(e));
  }
}
