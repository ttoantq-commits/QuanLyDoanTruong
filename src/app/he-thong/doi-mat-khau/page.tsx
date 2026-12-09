import type { Metadata } from "next";
import { batBuocQtht } from "@/lib/auth/phien-hien-tai";
import { hanhDongDoiMatKhauQtht } from "@/app/actions/xac-thuc";
import { FormDoiMatKhau } from "@/components/form-doi-mat-khau";

export const metadata: Metadata = { title: "Đổi mật khẩu quản trị hệ thống" };

export default async function TrangDoiMkQtht() {
  const p = await batBuocQtht(true);
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <h1 className="mb-1 text-xl font-bold">Đổi mật khẩu</h1>
      <p className="mb-4 text-sm text-slate-500">Quản trị hệ thống · {p.qtht.tenDangNhap}</p>
      <div className="the"><FormDoiMatKhau action={hanhDongDoiMatKhauQtht} /></div>
    </main>
  );
}
