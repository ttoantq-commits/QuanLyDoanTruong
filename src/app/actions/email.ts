"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocDangNhap, layIp } from "@/lib/auth/phien-hien-tai";
import { datEmailCuaToi, datLaiBangLienKet, guiThuEmailTruong, luuCauHinhEmailTruong, yeuCauDatLaiMatKhau } from "@/lib/services/email-tai-khoan";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

async function goc() {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function hdDatEmail(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  try {
    const e = await datEmailCuaToi(p, { email: s(f, "email"), matKhau: s(f, "matKhau") }, await layIp());
    revalidatePath("/tai-khoan-cua-toi");
    return { thongBao: e ? `Đã lưu email ${e}. Từ nay có thể đăng nhập bằng email và lấy lại mật khẩu qua email.` : "Đã gỡ email." };
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
}

export async function hdQuenMatKhau(_: KetQua, f: FormData): Promise<KetQua> {
  try {
    return { thongBao: await yeuCauDatLaiMatKhau({ tenHoacEmail: s(f, "tenHoacEmail"), goc: await goc() }, await layIp()) };
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
}

export async function hdDatLaiMatKhau(_: KetQua, f: FormData): Promise<KetQua> {
  try {
    if (s(f, "matKhauMoi") !== s(f, "nhapLai")) return { loi: "Hai lần nhập mật khẩu mới không khớp." };
    await datLaiBangLienKet({ token: s(f, "t"), matKhauMoi: s(f, "matKhauMoi") }, await layIp());
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
  redirect("/dang-nhap?da-dat-lai=1");
}

export async function hdLuuEmailTruong(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  try {
    await luuCauHinhEmailTruong(p, { diaChi: s(f, "diaChi"), matKhau: s(f, "matKhau"), tenHienThi: s(f, "tenHienThi") }, await layIp());
    if (!s(f, "diaChi").trim()) { revalidatePath("/quan-tri/truong"); return { thongBao: "Đã tắt gửi thư." }; }
    // Lưu xong thì gửi thử ngay: thành công → dấu tích xanh.
    try {
      const den = await guiThuEmailTruong(p);
      revalidatePath("/quan-tri/truong");
      return { thongBao: `✓ Đã lưu và gửi thử thành công tới ${den}. Tài khoản Gmail Đoàn trường đang hoạt động.` };
    } catch (e) {
      revalidatePath("/quan-tri/truong");
      return { loi: `Đã lưu nhưng gửi thử thất bại: ${thongDiepLoi(e)}` };
    }
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
}

export async function hdGuiThuEmail(): Promise<KetQua> {
  const p = await batBuocDangNhap();
  try {
    const den = await guiThuEmailTruong(p);
    revalidatePath("/quan-tri/truong");
    return { thongBao: `✓ Đã gửi thư thử tới ${den}. Kiểm tra hộp thư (cả mục Spam).` };
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
}
