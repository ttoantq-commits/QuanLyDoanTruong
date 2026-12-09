import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { docTep } from "@/lib/services/tin-nhan";
import { thongDiepLoi } from "@/lib/loi";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await layPhienTruong();
  if (!p) return new Response("Chưa đăng nhập", { status: 401 });
  try {
    const { id } = await params;
    const t = await docTep(p, id);
    const anh = t.loai.startsWith("image/");
    return new Response(new Uint8Array(t.duLieu), {
      headers: {
        "content-type": t.loai,
        "content-disposition": `${anh ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(t.ten)}`,
        "cache-control": "private, max-age=86400",
        "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (e) {
    return new Response(thongDiepLoi(e), { status: 403 });
  }
}
