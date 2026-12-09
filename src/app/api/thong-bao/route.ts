import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { daXemThongBao, thongBao } from "@/lib/services/thong-bao";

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
