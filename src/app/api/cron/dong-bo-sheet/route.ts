// Vercel Cron (hằng ngày): chạy lại các yêu cầu đồng bộ Google Sheets còn tồn đọng. Bảo vệ bằng CRON_SECRET.
import { timingSafeEqual } from "node:crypto";
import { chayTonDong } from "@/lib/services/dong-bo-sheet";

export const maxDuration = 300;

export async function GET(req: Request) {
  const bi = process.env.CRON_SECRET;
  const nhan = Buffer.from(req.headers.get("authorization") ?? "");
  const dung = Buffer.from(`Bearer ${bi ?? ""}`);
  if (!bi || nhan.length !== dung.length || !timingSafeEqual(nhan, dung)) return new Response("Không có quyền", { status: 401 });
  return Response.json(await chayTonDong());
}
