import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { hanhDongDangXuat } from "@/app/actions/xac-thuc";
import { TEN_VAI_TRO } from "@/lib/vai-tro";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hanhDongSuaHoTenCuaToi } from "@/app/actions/tai-khoan";

export const metadata: Metadata = { title: "Cá nhân" };

export default async function TaiKhoanCuaToi() {
  const p = await batBuocDangNhap();
  return (
    <div className="mx-auto max-w-md space-y-4">
      <section className="the space-y-1 text-sm">
        <h1 className="mb-2 text-lg font-bold">Tài khoản của tôi</h1>
        <div><span className="text-slate-500">Trường:</span> {p.truong.ten} ({p.truong.ma})</div>
        <div><span className="text-slate-500">Tên đăng nhập:</span> {p.nguoiDung.tenDangNhap}</div>
        <div><span className="text-slate-500">Vai trò:</span> {p.vaiTro.map((v) => TEN_VAI_TRO[v.vaiTro] + (v.tenLop ? ` lớp ${v.tenLop}` : "")).join(", ") || "—"}</div>
      </section>
      <section className="the">
        <FormHanhDong action={hanhDongSuaHoTenCuaToi} className="space-y-2">
          <label className="nhan" htmlFor="hoTen">Họ và tên (hiện trong báo cáo, chữ ký)</label>
          <input id="hoTen" name="hoTen" className="o-nhap" required maxLength={100} defaultValue={p.nguoiDung.hoTen} />
          <NutGui className="nut-chinh">Lưu họ tên</NutGui>
        </FormHanhDong>
      </section>
      <section className="the flex flex-col gap-3">
        <Link href="/doi-mat-khau" className="nut-phu">Đổi mật khẩu</Link>
        <form action={hanhDongDangXuat}><button className="nut-phu w-full">Đăng xuất</button></form>
        <form action={hanhDongDangXuat}>
          <input type="hidden" name="moiThietBi" value="1" />
          <button className="nut-nguy w-full">Đăng xuất trên mọi thiết bị</button>
        </form>
      </section>
    </div>
  );
}
