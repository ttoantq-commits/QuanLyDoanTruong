import type { Metadata } from "next";
import Link from "next/link";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdQuenMatKhau } from "@/app/actions/email";

export const metadata: Metadata = { title: "Quên mật khẩu" };

export default function QuenMatKhau() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <h1 className="mb-1 text-xl font-bold">Quên mật khẩu</h1>
      <p className="mb-4 text-sm text-slate-500">Nhập tên đăng nhập (vd c3mq.nguyenvanan) hoặc email đã gắn với tài khoản. Hệ thống gửi liên kết đặt mật khẩu mới vào email.</p>
      <div className="the">
        <FormHanhDong action={hdQuenMatKhau} className="space-y-3">
          <label className="nhan" htmlFor="tenHoacEmail">Tên đăng nhập hoặc email</label>
          <input id="tenHoacEmail" name="tenHoacEmail" className="o-nhap" required autoCapitalize="none" autoComplete="username" />
          <NutGui className="nut-chinh w-full py-3">Gửi liên kết đặt lại</NutGui>
        </FormHanhDong>
      </div>
      <p className="mt-4 text-center text-xs text-slate-500">Tài khoản chưa gắn email? Nhờ Quản trị trường đặt lại mật khẩu (Quản trị › Tài khoản).</p>
      <Link href="/dang-nhap" className="mt-3 text-center text-sm text-doan">← Quay lại đăng nhập</Link>
    </main>
  );
}
