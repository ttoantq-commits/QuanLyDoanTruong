import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { xuatExcelKy, type LoaiKy } from "@/lib/services/bao-cao-ky";
import { thongDiepLoi } from "@/lib/loi";

export async function GET(req: Request) {
  const p = await layPhienTruong();
  if (!p) return new Response("Chưa đăng nhập", { status: 401 });
  const q = new URL(req.url).searchParams;
  try {
    const { ten, buf } = await xuatExcelKy(p, (q.get("loai") ?? "TUAN") as LoaiKy, q.get("id"));
    return new Response(new Uint8Array(buf), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${ten}"`,
      },
    });
  } catch (e) {
    return new Response(thongDiepLoi(e), { status: 400 });
  }
}
