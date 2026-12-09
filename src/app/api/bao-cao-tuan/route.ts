import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { xuatExcelBaoCao } from "@/lib/services/bao-cao";
import { thongDiepLoi } from "@/lib/loi";

export async function GET(req: Request) {
  const p = await layPhienTruong();
  if (!p) return new Response("Chưa đăng nhập", { status: 401 });
  const tuan = new URL(req.url).searchParams.get("tuan") ?? "";
  try {
    const { ten, buf } = await xuatExcelBaoCao(p, tuan);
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
