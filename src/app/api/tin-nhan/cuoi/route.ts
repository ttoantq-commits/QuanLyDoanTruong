import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { tinCuoi } from "@/lib/services/tin-nhan";

export const dynamic = "force-dynamic";

/** Id tin mới nhất của nhóm cờ đỏ (không có ?cd) hoặc hội thoại riêng ?cd=. */
export async function GET(req: Request) {
  const p = await layPhienTruong();
  if (!p) return Response.json({ id: null }, { status: 401 });
  const cd = new URL(req.url).searchParams.get("cd");
  try { return Response.json({ id: await tinCuoi(p, cd || null) }); } catch { return Response.json({ id: null }, { status: 403 }); }
}
