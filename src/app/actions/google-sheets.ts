"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { LoiNghiepVu, thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocDangNhap, layIp } from "@/lib/auth/phien-hien-tai";
import * as ds from "@/lib/services/dong-bo-sheet";
import { duongAnToan } from "@/lib/google/luong";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

/** Lưu email Google rồi chuyển sang Google để xác minh. */
export async function hdKhaiBaoEmail(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap(true);
  try {
    await ds.khaiBaoEmail(p, s(f, "email"), await layIp());
  } catch (e) {
    return { loi: thongDiepLoi(e), lan: Date.now() };
  }
  redirect(`/api/google/xac-minh/bat-dau?ve=${encodeURIComponent(duongAnToan(s(f, "ve"), "/tong-quan"))}`);
}

async function chay(fn: (p: Awaited<ReturnType<typeof batBuocDangNhap>>, ip: string | null) => Promise<string>): Promise<KetQua> {
  const p = await batBuocDangNhap();
  try {
    const thongBao = await fn(p, await layIp());
    revalidatePath("/quan-tri/google-sheets");
    return { thongBao, lan: Date.now() };
  } catch (e) {
    return { loi: thongDiepLoi(e), lan: Date.now() };
  }
}
const ketQua = (kq: { ok: boolean; loi?: string }, viec: string) => {
  if (kq.ok) return `${viec}: thành công.`;
  throw new LoiNghiepVu(`${viec} chưa thành công: ${kq.loi ?? "lỗi không rõ"}`);
};

export const hdDongBoToanBo = async (_: KetQua, f: FormData) =>
  chay(async (p) => ketQua(await ds.dongBoNgay(p, { loai: "TOAN_BO" }), "Đồng bộ toàn bộ"));
export const hdDongBoLai = async (_: KetQua, f: FormData) =>
  chay(async (p) => ketQua(await ds.dongBoNgay(p, { loai: "DONG_BO_LAI", tuanId: s(f, "tuanId") || null }), "Đồng bộ lại"));
export const hdNgatKetNoi = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => { void f; await ds.ngatKetNoi(p, ip); return "Đã ngắt kết nối Google Sheets. File trên Google Drive vẫn giữ nguyên."; });
