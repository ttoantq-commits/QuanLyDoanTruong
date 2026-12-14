"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { dangKyTruong, dangNhapEmail } from "@/lib/services/dang-ky";
import { datCookiePhien, layIp, layThietBi } from "@/lib/auth/phien-hien-tai";
import { COOKIE_CHO, moKy } from "@/lib/auth/google";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function hanhDongDangKy(_: KetQua, f: FormData): Promise<KetQua> {
  try {
    const jar = await cookies();
    const g = s(f, "google") === "1" ? moKy<{ sub: string; email: string; hoTen: string }>(jar.get(COOKIE_CHO)?.value) : null;
    if (s(f, "google") === "1" && !g) return { loi: "Phiên Google đã hết hạn. Vui lòng bấm “Đăng ký bằng Google” lại." };
    if (!g && s(f, "matKhau") !== s(f, "nhapLai")) return { loi: "Mật khẩu nhập lại không khớp." };
    const r = await dangKyTruong({
      hoTen: s(f, "hoTen"), email: g ? g.email : s(f, "email"), matKhau: g ? undefined : s(f, "matKhau"), google: g ? { sub: g.sub } : undefined,
      maTruong: s(f, "maTruong"), tenTruong: s(f, "tenTruong"), tenDonVi: s(f, "tenDonVi"), capTren: s(f, "capTren"), diaDanh: s(f, "diaDanh"), xaPhuong: s(f, "xaPhuong"),
    }, { ip: await layIp(), thietBi: await layThietBi() });
    await datCookiePhien("TRUONG", r.token);
    if (g) jar.delete(COOKIE_CHO);
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
  redirect("/tong-quan?moi=1");
}

export async function hanhDongDangNhapEmail(_: KetQua, f: FormData): Promise<KetQua> {
  let phaiDoiMk = false;
  try {
    const r = await dangNhapEmail({ email: s(f, "email"), matKhau: s(f, "matKhau"), ip: await layIp(), thietBi: await layThietBi() });
    await datCookiePhien("TRUONG", r.token);
    phaiDoiMk = r.phaiDoiMk;
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
  redirect(phaiDoiMk ? "/doi-mat-khau" : "/tong-quan");
}
