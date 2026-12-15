"use server";
import { revalidatePath } from "next/cache";
import { thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocDangNhap, layIp } from "@/lib/auth/phien-hien-tai";
import { xoaHocSinh } from "@/lib/services/xoa-cau-hinh";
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
const docHs = (f: FormData): hs.NhapHocSinh => ({
  hoTen: s(f, "hoTen"), stt: s(f, "stt"), cccd: s(f, "cccd"), ngaySinh: s(f, "ngaySinh"), gioiTinh: s(f, "gioiTinh"),
  diaChi: s(f, "diaChi"), doanVien: s(f, "doanVien") === "1", choO: s(f, "choO"), ghiChu: s(f, "ghiChu"), dangDung: s(f, "dangDung") === "1",
});
export const hdThemHocSinh = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => `Đã thêm ${await hs.themHocSinh(p, s(f, "lopId"), docHs(f), ip)}.`);
export const hdSuaHocSinh = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await hs.suaChiTietHocSinh(p, s(f, "id"), docHs(f), ip);
    return "Đã lưu.";
  });

export const hdNhapExcelHocSinh = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const file = f.get("file");
    if (!(file instanceof File) || file.size === 0) throw new LoiNghiepVu("Hãy chọn file Excel (.xlsx).");
    const r = await nhapExcelHocSinh(p, await file.arrayBuffer(), ip);
    return `Đã nhập: thêm ${r.them} học sinh, cập nhật ${r.capNhat}.${r.lopMoi.length ? ` Tự tạo lớp mới: ${r.lopMoi.join(", ")}.` : ""}`;
  });
export const hdXoaHocSinh = async (_: KetQua, f: FormData) => chay((p, ip) => xoaHocSinh(p, s(f, "id"), ip));
