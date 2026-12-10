"use server";
import { redirect } from "next/navigation";
import { thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { dangNhapQtht, dangNhapTruong, dangXuat, doiMatKhau, laEmailQtht } from "@/lib/services/xac-thuc";
import { coEmailTruong, dangNhapEmail } from "@/lib/services/dang-ky";
import {
  batBuocDangNhap, batBuocQtht, datCookiePhien, layIp, layThietBi, layToken, xoaCookiePhien,
} from "@/lib/auth/phien-hien-tai";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function hanhDongDangNhap(_: KetQua, f: FormData): Promise<KetQua> {
  let phaiDoiMk = false;
  let den = "";
  try {
    const ten = s(f, "tenDangNhap").trim();
    const may = { ip: await layIp(), thietBi: await layThietBi() };
    // Email của Quản trị hệ thống: vào quyền quản trị (và cả trường nếu email đó cũng gắn tài khoản trường)
    if (ten.includes("@") && (await laEmailQtht(ten))) {
      const q = await dangNhapQtht({ tenDangNhap: ten, matKhau: s(f, "matKhau"), ...may });
      await datCookiePhien("HE_THONG", q.token);
      if (await coEmailTruong(ten)) {
        const r = await dangNhapEmail({ email: ten, matKhau: s(f, "matKhau"), ...may }).catch(() => null);
        if (r) await datCookiePhien("TRUONG", r.token);
      }
      den = q.phaiDoiMk ? "/he-thong/doi-mat-khau" : "/he-thong";
    }
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
  if (den) redirect(den);
  try {
    const ten = s(f, "tenDangNhap").trim();
    const may = { ip: await layIp(), thietBi: await layThietBi() };
    const r = ten.includes("@")
      ? await dangNhapEmail({ email: ten, matKhau: s(f, "matKhau"), ...may })
      : await dangNhapTruong({ maTruong: s(f, "maTruong"), tenDangNhap: ten, matKhau: s(f, "matKhau"), ...may });
    await datCookiePhien("TRUONG", r.token);
    phaiDoiMk = r.phaiDoiMk;
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
  redirect(phaiDoiMk ? "/doi-mat-khau" : "/tong-quan");
}

export async function hanhDongDangNhapQtht(_: KetQua, f: FormData): Promise<KetQua> {
  let phaiDoiMk = false;
  try {
    const r = await dangNhapQtht({ tenDangNhap: s(f, "tenDangNhap"), matKhau: s(f, "matKhau"), ip: await layIp(), thietBi: await layThietBi() });
    await datCookiePhien("HE_THONG", r.token);
    phaiDoiMk = r.phaiDoiMk;
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
  redirect(phaiDoiMk ? "/he-thong/doi-mat-khau" : "/he-thong");
}

export async function hanhDongDangXuat(f: FormData) {
  const moi = s(f, "moiThietBi") === "1";
  await dangXuat(await layToken("TRUONG"), moi, await layIp());
  await xoaCookiePhien("TRUONG");
  redirect("/dang-nhap");
}

export async function hanhDongDangXuatQtht() {
  await dangXuat(await layToken("HE_THONG"), false, await layIp());
  await xoaCookiePhien("HE_THONG");
  redirect("/he-thong/dang-nhap");
}

function kiemTraNhapLai(f: FormData) {
  if (s(f, "matKhauMoi") !== s(f, "nhapLai")) return "Mật khẩu nhập lại không khớp.";
  return null;
}

export async function hanhDongDoiMatKhau(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap(true);
  const loiNhapLai = kiemTraNhapLai(f);
  if (loiNhapLai) return { loi: loiNhapLai };
  try {
    const ip = await layIp();
    await doiMatKhau(p, { matKhauCu: s(f, "matKhauCu"), matKhauMoi: s(f, "matKhauMoi"), ip });
    // Mọi phiên đã bị thu hồi: đăng nhập lại ngay cho thiết bị đang dùng
    const r = await dangNhapTruong({ maTruong: p.truong.ma, tenDangNhap: p.nguoiDung.tenDangNhap, matKhau: s(f, "matKhauMoi"), ip, thietBi: await layThietBi() });
    await datCookiePhien("TRUONG", r.token);
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
  redirect("/tong-quan?da-doi-mk=1");
}

export async function hanhDongDoiMatKhauQtht(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocQtht(true);
  const loiNhapLai = kiemTraNhapLai(f);
  if (loiNhapLai) return { loi: loiNhapLai };
  try {
    const ip = await layIp();
    await doiMatKhau(p, { matKhauCu: s(f, "matKhauCu"), matKhauMoi: s(f, "matKhauMoi"), ip });
    const r = await dangNhapQtht({ tenDangNhap: p.qtht.tenDangNhap, matKhau: s(f, "matKhauMoi"), ip, thietBi: await layThietBi() });
    await datCookiePhien("HE_THONG", r.token);
  } catch (e) {
    return { loi: thongDiepLoi(e) };
  }
  redirect("/he-thong");
}
