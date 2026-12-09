import type { Metadata } from "next";
import Link from "next/link";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdDatLaiMatKhau } from "@/app/actions/email";
import { kiemTraLienKetDatLai } from "@/lib/services/email-tai-khoan";

export const metadata: Metadata = { title: "Đặt mật khẩu mới" };

export default async function DatLaiMatKhau({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const t = (await searchParams).t ?? "";
  const ten = await kiemTraLienKetDatLai(t);
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <h1 className="mb-1 text-xl font-bold">Đặt mật khẩu mới</h1>
      {ten ? (
        <>
          <p className="mb-4 text-sm text-slate-500">Tài khoản: <b>{ten}</b></p>
          <div className="the">
            <FormHanhDong action={hdDatLaiMatKhau} className="space-y-3">
              <input type="hidden" name="t" value={t} />
              <label className="nhan" htmlFor="matKhauMoi">Mật khẩu mới (ít nhất 8 ký tự)</label>
              <input id="matKhauMoi" name="matKhauMoi" type="password" className="o-nhap" required minLength={8} autoComplete="new-password" />
              <label className="nhan" htmlFor="nhapLai">Nhập lại mật khẩu mới</label>
              <input id="nhapLai" name="nhapLai" type="password" className="o-nhap" required minLength={8} autoComplete="new-password" />
              <NutGui className="nut-chinh w-full py-3">Lưu mật khẩu mới</NutGui>
            </FormHanhDong>
          </div>
        </>
      ) : (
        <p className="the text-sm text-red-700">Liên kết đã hết hạn hoặc đã được dùng. <Link href="/quen-mat-khau" className="text-doan underline">Yêu cầu liên kết mới</Link>.</p>
      )}
      <Link href="/dang-nhap" className="mt-4 text-center text-sm text-doan">← Quay lại đăng nhập</Link>
    </main>
  );
}
