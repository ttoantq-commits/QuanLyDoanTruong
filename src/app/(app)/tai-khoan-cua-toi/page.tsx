import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { hanhDongDangXuat, hanhDongDoiMatKhau } from "@/app/actions/xac-thuc";
import { FormDoiMatKhau } from "@/components/form-doi-mat-khau";
import { TEN_VAI_TRO } from "@/lib/vai-tro";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hanhDongSuaHoTenCuaToi } from "@/app/actions/tai-khoan";
import { hdDatEmail } from "@/app/actions/email";
import { emailCuaToi } from "@/lib/services/email-tai-khoan";
import { emailGoogleCuaToi } from "@/lib/services/dong-bo-sheet";
import { googleBat } from "@/lib/auth/google";
import { coVaiTro } from "@/lib/services/phan-quyen";

export const metadata: Metadata = { title: "Cá nhân" };

export default async function TaiKhoanCuaToi() {
  const p = await batBuocDangNhap();
  const email = await emailCuaToi(p);
  const eg = coVaiTro(p, "DOAN_TRUONG", "QUAN_TRI_TRUONG") ? await emailGoogleCuaToi(p) : null;
  return (
    <div className="space-y-4">
      <section className="the space-y-3">
        <h1 className="text-lg font-bold">Tài khoản của tôi</h1>
        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1.2fr)] lg:items-end">
          <div><div className="nhan">Trường</div><div className="font-medium">{p.truong.ten} ({p.truong.ma})</div></div>
          <div><div className="nhan">Tên đăng nhập</div><div className="font-medium">{p.nguoiDung.tenDangNhap}</div></div>
          <div><div className="nhan">Vai trò</div><div className="font-medium">{p.vaiTro.map((v) => TEN_VAI_TRO[v.vaiTro] + (v.tenLop ? ` lớp ${v.tenLop}` : "")).join(", ") || "—"}</div></div>
          <FormHanhDong tuLuu action={hanhDongSuaHoTenCuaToi}>
            <label className="nhan" htmlFor="hoTen">Họ và tên</label>
            <input id="hoTen" name="hoTen" className="o-nhap" required maxLength={100} defaultValue={p.nguoiDung.hoTen} />
          </FormHanhDong>
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <section className="the space-y-3">
          <h2 className="font-bold">Email</h2>
          <FormHanhDong action={hdDatEmail} className="grid gap-3 sm:grid-cols-2 sm:items-end">
            <div><label className="nhan" htmlFor="email">Email (đăng nhập, lấy lại mật khẩu)</label>
              <input id="email" name="email" type="email" className="o-nhap" maxLength={254} defaultValue={email ?? ""} placeholder="ten@gmail.com" autoComplete="email" /></div>
            <div><label className="nhan" htmlFor="matKhauEmail">Mật khẩu hiện tại</label>
              <input id="matKhauEmail" name="matKhau" type="password" className="o-nhap" required autoComplete="current-password" /></div>
            <div className="flex items-center gap-3 sm:col-span-2">
              <NutGui className="nut-chinh">{email ? "Lưu email" : "Gắn email"}</NutGui>
              <span className="text-xs text-slate-500">Để trống email rồi lưu để gỡ.</span>
            </div>
          </FormHanhDong>
          {coVaiTro(p, "DOAN_TRUONG", "QUAN_TRI_TRUONG") && googleBat() && (
            <div className="border-t border-slate-100 pt-3 text-sm">
              <div className="font-semibold">Email Google (kết nối Google Sheets)</div>
              {eg ? <p>{eg.email} · {eg.daXacMinh ? <span className="text-green-700">Đã xác minh</span> : <span className="text-amber-700">Chưa xác minh</span>}</p> : <p className="text-slate-500">Chưa khai báo.</p>}
              <Link className="text-doan" href="/bo-sung-email?ve=/tai-khoan-cua-toi">{eg ? "Đổi / xác minh email Google" : "Khai báo email Google"}</Link>
            </div>
          )}
        </section>
        <section className="the space-y-3">
          <h2 className="font-bold">Đổi mật khẩu</h2>
          <FormDoiMatKhau action={hanhDongDoiMatKhau} gon />
        </section>
      </div>
      <section className="the flex flex-wrap gap-3">
        <form action={hanhDongDangXuat}><button className="nut-phu">Đăng xuất</button></form>
        <form action={hanhDongDangXuat}>
          <input type="hidden" name="moiThietBi" value="1" />
          <button className="nut-nguy">Đăng xuất trên mọi thiết bị</button>
        </form>
      </section>
    </div>
  );
}
