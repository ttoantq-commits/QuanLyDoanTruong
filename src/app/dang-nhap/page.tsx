import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { FormDangNhap } from "./form";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function TrangDangNhap() {
  if (await layPhienTruong()) redirect("/tong-quan");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-doan text-2xl font-bold text-white">TĐ</div>
        <h1 className="text-xl font-bold">Thi đua Đoàn trường</h1>
        <p className="text-sm text-slate-500">Đăng nhập bằng tài khoản do trường cấp</p>
      </div>
      <div className="the">
        <FormDangNhap />
      </div>
      <p className="mt-6 text-center text-xs text-slate-400">Quên mật khẩu? Liên hệ Quản trị trường để đặt lại.</p>
    </main>
  );
}
