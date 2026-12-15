"use server";
import { revalidatePath } from "next/cache";
import { LoiNghiepVu, thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocDangNhap, layIp } from "@/lib/auth/phien-hien-tai";
import * as gv from "@/lib/services/giao-vien";
import { luuChucVu } from "@/lib/services/to-chuc-doan";
import { boNhiemVuNguoi, giaoNhiemVuNguoi } from "@/lib/services/tai-khoan-nguoi";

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

export const hdThemGiaoVien = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) =>
    `Đã thêm ${await gv.themGiaoVien(p, { hoTen: s(f, "hoTen"), cccd: s(f, "cccd"), mon: s(f, "mon"), dienThoai: s(f, "dienThoai") }, ip)}.`);
export const hdXoaGiaoVien = async (_: KetQua, f: FormData) => chay((p, ip) => gv.xoaGiaoVien(p, s(f, "id"), ip));
export const hdNhapExcelGiaoVien = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const file = f.get("file");
    if (!(file instanceof File) || file.size === 0) throw new LoiNghiepVu("Hãy chọn file Excel (.xlsx).");
    const r = await gv.nhapExcelGiaoVien(p, await file.arrayBuffer(), ip);
    return `Đã cập nhật: thêm ${r.them}, sửa ${r.capNhat}, không đổi ${r.giuNguyen}.`;
  });
export const hdSuaGiaoVien = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await gv.suaGiaoVien(p, s(f, "id"), { hoTen: s(f, "hoTen"), cccd: s(f, "cccd"), mon: s(f, "mon"), dienThoai: s(f, "dienThoai"), dangDung: s(f, "dangDung") === "1" }, ip);
    return "Đã lưu.";
  });
export const hdDatChuNhiem = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await gv.datChuNhiem(p, s(f, "lopId"), s(f, "giaoVienId") || null, ip);
    return "Đã lưu GVCN.";
  });
/** Từ danh sách giáo viên: chọn lớp chủ nhiệm cho một giáo viên (bỏ lớp cũ nếu đổi). */
export const hdDatLopChuNhiem = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const gvId = s(f, "giaoVienId"), lop = s(f, "lopId"), cu = s(f, "lopCu");
    if (cu && cu !== lop) await gv.datChuNhiem(p, cu, null, ip);
    if (lop) await gv.datChuNhiem(p, lop, gvId, ip);
    return "Đã lưu lớp chủ nhiệm.";
  });
export const hdThemBoMon = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await gv.themBoMon(p, { lopId: s(f, "lopId"), giaoVienId: s(f, "giaoVienId"), mon: s(f, "mon") }, ip);
    return "Đã thêm giáo viên bộ môn.";
  });
export const hdXoaBoMon = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await gv.xoaBoMon(p, s(f, "id"), ip);
    return "Đã bỏ phân công.";
  });
export const hdLuuChucVu = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const loai = s(f, "loai") === "GV" ? "GV" : "HS";
    const nguoiId = loai === "GV" ? s(f, "giaoVienId") : s(f, "hocSinhId");
    if (!nguoiId) throw new LoiNghiepVu(loai === "GV" ? "Chưa chọn giáo viên." : "Chưa chọn học sinh.");
    const cv = f.getAll("chucVu").map(String);
    await luuChucVu(p, { loai, nguoiId, chucVu: cv }, ip);
    return cv.length ? "Đã lưu chức vụ." : "Đã bỏ khỏi tổ chức Đoàn.";
  });

const thongBaoTaiKhoan = (r: { hoTen: string; tenDangNhap: string; matKhau: string | null }) =>
  r.matKhau
    ? ` Đã tạo tài khoản ${r.tenDangNhap}, mật khẩu mặc định ${r.matKhau} (đổi khi đăng nhập lần đầu).`
    : ` Tài khoản: ${r.tenDangNhap}.`;

export const hdGiaoNhiemVu = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    const loai = s(f, "loai") === "GV" ? "GV" : "HS";
    const nguoiId = loai === "GV" ? s(f, "giaoVienId") : s(f, "hocSinhId");
    if (!nguoiId) throw new LoiNghiepVu(loai === "GV" ? "Chưa chọn giáo viên." : "Chưa chọn học sinh.");
    const r = await giaoNhiemVuNguoi(p, {
      loai, nguoiId, nhiemVu: s(f, "nhiemVu"), tenKhac: s(f, "tenKhac"), tuNgay: s(f, "tuNgay"), denNgay: s(f, "denNgay"), ghiChu: s(f, "ghiChu"),
    }, ip);
    return `Đã giao nhiệm vụ cho ${r.hoTen}.${thongBaoTaiKhoan(r)}`;
  });
export const hdBoNhiemVu = async (_: KetQua, f: FormData) =>
  chay(async (p, ip) => {
    await boNhiemVuNguoi(p, s(f, "id"), ip);
    return "Đã bỏ nhiệm vụ.";
  });
