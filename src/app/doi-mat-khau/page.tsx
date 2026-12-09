import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { hanhDongDoiMatKhau } from "@/app/actions/xac-thuc";
import { FormDoiMatKhau } from "@/components/form-doi-mat-khau";

export const metadata: Metadata = { title: "Đổi mật khẩu" };

export default async function TrangDoiMatKhau() {
  const p = await batBuocDangNhap(true);
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <h1 className="mb-1 text-xl font-bold">Đổi mật khẩu</h1>
      <p className="mb-4 text-sm text-slate-500">
        {p.truong.ten} · {p.nguoiDung.hoTen} ({p.nguoiDung.tenDangNhap})
        {p.nguoiDung.phaiDoiMk && <><br /><span className="font-medium text-amber-700">Bạn cần đổi mật khẩu tạm trước khi sử dụng.</span></>}
      </p>
      <div className="the"><FormDoiMatKhau action={hanhDongDoiMatKhau} /></div>
      {!p.nguoiDung.phaiDoiMk && <Link href="/tong-quan" className="mt-4 text-center text-sm text-doan">← Quay lại</Link>}
    </main>
  );
}
