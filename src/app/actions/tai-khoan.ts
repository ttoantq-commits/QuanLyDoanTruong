"use server";
import { revalidatePath } from "next/cache";
import { LoiNghiepVu, thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocDangNhap, layIp } from "@/lib/auth/phien-hien-tai";
import * as tk from "@/lib/services/tai-khoan";
import { taoTaiKhoanChoNguoi } from "@/lib/services/tai-khoan-nguoi";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

async function chay(fn: () => Promise<KetQua>): Promise<KetQua> {
  try {
    const kq = await fn();
    revalidatePath("/quan-tri/tai-khoan");
    return { ...kq, lan: Date.now() };
  } catch (e) {
    return { loi: thongDiepLoi(e), lan: Date.now() };
  }
}

export async function hanhDongTaoTaiKhoan(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  return chay(async () => {
    const r = await tk.taoTaiKhoan(p, {
      tenDangNhap: s(f, "tenDangNhap"), hoTen: s(f, "hoTen"),
      vaiTro: f.getAll("vaiTro").map(String), lopId: s(f, "lopId") || null,
    }, await layIp());
    return { thongBao: `Đã tạo tài khoản "${s(f, "tenDangNhap").trim()}".`, matKhauTam: r.matKhauTam };
  });
}

export async function hanhDongSuaHoTen(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  return chay(async () => {
    await tk.suaHoTen(p, s(f, "id"), s(f, "hoTen"), await layIp());
    return { thongBao: "Đã lưu họ tên." };
  });
}

export async function hanhDongKhoa(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  const khoa = s(f, "khoa") === "1";
  return chay(async () => {
    await tk.khoaTaiKhoan(p, s(f, "id"), khoa, await layIp());
    return { thongBao: khoa ? "Đã khóa tài khoản." : "Đã mở khóa tài khoản." };
  });
}

export async function hanhDongDatLaiMatKhau(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  return chay(async () => {
    const r = await tk.datLaiMatKhau(p, s(f, "id"), await layIp(), s(f, "matKhauMoi"));
    return { thongBao: "Đã đặt lại mật khẩu. Người dùng phải đổi mật khẩu ở lần đăng nhập tới.", matKhauTam: r.matKhauTam };
  });
}

export async function hanhDongGanVaiTro(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  return chay(async () => {
    await tk.ganVaiTro(p, s(f, "id"), s(f, "vaiTro"), s(f, "lopId") || null, await layIp());
    return { thongBao: "Đã gán vai trò." };
  });
}

export async function hanhDongThuHoiVaiTro(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  return chay(async () => {
    await tk.thuHoiVaiTro(p, s(f, "vaiTroId"), await layIp());
    return { thongBao: "Đã thu hồi vai trò." };
  });
}

export async function hanhDongSuaHoTenCuaToi(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  return chay(async () => {
    await tk.suaHoTenCuaToi(p, s(f, "hoTen"), await layIp());
    revalidatePath("/", "layout");
    return { thongBao: "Đã lưu họ tên. Báo cáo sẽ dùng tên mới." };
  });
}

export async function hanhDongDatEmail(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  return chay(async () => {
    await tk.datEmailTaiKhoan(p, s(f, "id"), s(f, "email"), await layIp());
    return { thongBao: s(f, "email").trim() ? "Đã lưu email." : "Đã gỡ email." };
  });
}

export async function hanhDongTaoTaiKhoanNguoi(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  const loai = s(f, "loaiNguoi");
  if (loai !== "GV" && loai !== "HS") return hanhDongTaoTaiKhoan(_, f);
  return chay(async () => {
    const nguoiId = loai === "GV" ? s(f, "giaoVienId") : s(f, "hocSinhId");
    if (!nguoiId) throw new LoiNghiepVu(loai === "GV" ? "Chưa chọn giáo viên." : "Chưa chọn học sinh.");
    const r = await taoTaiKhoanChoNguoi(p, {
      loai, nguoiId, tenDangNhap: s(f, "tuSinh") === "1" ? "" : s(f, "tenDangNhap"), vaiTro: f.getAll("vaiTro").map(String), lopId: s(f, "lopId") || null,
    }, await layIp());
    return { thongBao: `Đã tạo tài khoản ${r.tenDangNhap} cho ${r.hoTen}. Mật khẩu mặc định: ${r.matKhau} (phải đổi khi đăng nhập lần đầu).` };
  });
}
