import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { mauExcelTongKet } from "@/lib/services/diem-tong-ket";
import { thongDiepLoi } from "@/lib/loi";

export async function GET() {
  const p = await layPhienTruong();
  if (!p) return new Response("Chưa đăng nhập", { status: 401 });
  try {
    const b = await mauExcelTongKet(p);
    return new Response(new Uint8Array(b), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="mau-diem-tong-ket.xlsx"`,
      },
    });
  } catch (e) {
    return new Response(thongDiepLoi(e), { status: 400 });
  }
}
