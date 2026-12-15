import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { xuatExcelGiaoVien } from "@/lib/services/giao-vien";
import { thongDiepLoi } from "@/lib/loi";

export async function GET() {
  const p = await layPhienTruong();
  if (!p) return new Response("Chưa đăng nhập", { status: 401 });
  try {
    const b = await xuatExcelGiaoVien(p);
    return new Response(new Uint8Array(b), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="danh-sach-giao-vien.xlsx"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    return new Response(thongDiepLoi(e), { status: 400 });
  }
}
