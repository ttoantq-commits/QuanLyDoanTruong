"use server";
import { revalidatePath } from "next/cache";
import { thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocDangNhap, layIp } from "@/lib/auth/phien-hien-tai";
import * as hs from "@/lib/services/hoc-sinh";
import { nhapExcelHocSinh } from "@/lib/services/excel-hoc-sinh";
import { LoiNghiepVu } from "@/lib/loi";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");
async function chay(fn: (p: Awaited<ReturnType<typeof batBuocDangNhap>>, ip: string | null) => Promise<string>): Promise<KetQua> {
  const p = await batBuocDangNhap();
  try {
    const thongBao = await fn(p, await layIp());
    revalidatePath("/", "layout");
    return { thongBao, lan: Date.now() };
  } catch (e) {
    return { loi: thongDiepLoi(e), lan: Date.now() };
  }
}
export const hdThemHocSinh = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => `Đã thêm ${await hs.themNhieuHocSinh(p, s(f, "lopId"), s(f, "danhSach"), ip)} học sinh.`);
export const hdSuaHocSinh = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await hs.suaHocSinh(p, s(f, "id"), { hoTen: s(f, "hoTen"), stt: s(f, "stt"), dangDung: s(f, "dangDung") === "1" }, ip);
    return "Đã lưu.";
  });

export const hdNhapExcelHocSinh = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const file = f.get("file");
    if (!(file instanceof File) || file.size === 0) throw new LoiNghiepVu("Hãy chọn file Excel (.xlsx).");
    const r = await nhapExcelHocSinh(p, await file.arrayBuffer(), ip);
    return `Đã nhập: thêm ${r.them} học sinh, cập nhật ${r.capNhat}.${r.lopMoi.length ? ` Tự tạo lớp mới: ${r.lopMoi.join(", ")}.` : ""}`;
  });
