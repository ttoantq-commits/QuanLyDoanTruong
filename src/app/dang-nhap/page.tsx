import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { googleBat } from "@/lib/auth/google";
import { FormDangNhap } from "./form";
import { FormDangNhapEmail } from "./form-email";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function TrangDangNhap({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
  if (await layPhienTruong()) redirect("/tong-quan");
  const { loi } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-doan text-2xl font-bold text-white">TĐ</div>
        <h1 className="text-xl font-bold">Thi đua Đoàn trường</h1>
      </div>
      {loi && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{loi.slice(0, 200)}</p>}
      <div className="the">
        <p className="mb-3 text-sm text-slate-500">Tài khoản do trường cấp (cờ đỏ, giáo viên, …)</p>
        <FormDangNhap />
      </div>
      <details className="the mt-3">
        <summary className="cursor-pointer text-sm font-medium">Người đăng ký trường: đăng nhập bằng email hoặc Google</summary>
        <div className="mt-3 space-y-3">
          {googleBat() && (
            <a href="/api/google/bat-dau" className="nut-phu w-full py-3 text-base"><span className="font-bold text-[#4285F4]">G</span> Đăng nhập bằng Google</a>
          )}
          <FormDangNhapEmail />
        </div>
      </details>
      <p className="mt-6 text-center text-sm">Trường chưa dùng phần mềm? <Link className="font-semibold text-doan" href="/dang-ky">Đăng ký trường mới</Link></p>
      <p className="mt-2 text-center text-xs text-slate-400">Quên mật khẩu? Liên hệ Quản trị trường để đặt lại.</p>
    </main>
  );
}
