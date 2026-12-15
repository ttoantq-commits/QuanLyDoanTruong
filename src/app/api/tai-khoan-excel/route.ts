import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { NHOM_TK, type NhomTk, xuatExcelTaiKhoan } from "@/lib/services/tai-khoan-nguoi";
import { thongDiepLoi } from "@/lib/loi";

export async function GET(req: Request) {
  const p = await layPhienTruong();
  if (!p) return new Response("Chưa đăng nhập", { status: 401 });
  try {
    const q = new URL(req.url).searchParams.get("nhom") ?? "TAT_CA";
    const nhom: NhomTk = q in NHOM_TK ? (q as NhomTk) : "TAT_CA";
    const b = await xuatExcelTaiKhoan(p, nhom);
    return new Response(new Uint8Array(b), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="tai-khoan-${nhom.toLowerCase().replace("_", "-")}.xlsx"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    return new Response(thongDiepLoi(e), { status: 400 });
  }
}
