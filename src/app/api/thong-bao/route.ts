import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { daXemThongBao, thongBao, xoaThongBao } from "@/lib/services/thong-bao";

export const dynamic = "force-dynamic";

export async function GET() {
  const p = await layPhienTruong();
  if (!p) return Response.json({ chuaDoc: 0, ds: [] }, { status: 401 });
  try { return Response.json(await thongBao(p)); } catch { return Response.json({ chuaDoc: 0, ds: [] }); }
}

/** Mở chuông = đã xem. */
export async function POST() {
  const p = await layPhienTruong();
  if (!p) return new Response(null, { status: 401 });
  await daXemThongBao(p);
  return new Response(null, { status: 204 });
}

/** Xóa thông báo: body {khoa} = xóa một thông báo; không có khoa = xóa tất cả. */
export async function DELETE(req: Request) {
  const p = await layPhienTruong();
  if (!p) return new Response(null, { status: 401 });
  const j = (await req.json().catch(() => ({}))) as { khoa?: unknown };
  await xoaThongBao(p, typeof j.khoa === "string" ? j.khoa : null);
  return new Response(null, { status: 204 });
}
