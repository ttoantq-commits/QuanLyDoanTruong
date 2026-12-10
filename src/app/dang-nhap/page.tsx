import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { layPhienQtht, layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { googleBat } from "@/lib/auth/google";
import { FormDangNhap } from "./form";
import { Hoac, NutGoogle, TheDangNhap } from "./the";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function TrangDangNhap({ searchParams }: { searchParams: Promise<{ loi?: string; "da-dat-lai"?: string }> }) {
  if (await layPhienQtht()) redirect("/he-thong");
  if (await layPhienTruong()) redirect("/tong-quan");
  const sp = await searchParams;
  const loi = sp.loi;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-5 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-doan text-2xl font-bold text-white">TĐ</div>
        <h1 className="text-xl font-bold">Thi đua Đoàn trường</h1>
      </div>
      <TheDangNhap dangChon="dang-nhap" />
      {sp["da-dat-lai"] && <p className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Đã đặt mật khẩu mới. Hãy đăng nhập.</p>}
      {loi && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{loi.slice(0, 200)}</p>}
      <div className="the">
        {googleBat() && <><NutGoogle chu="Đăng nhập bằng Google" /><Hoac /></>}
        <FormDangNhap />
      </div>
      <Link href="/quen-mat-khau" className="mt-4 text-center text-sm text-doan">Quên mật khẩu?</Link>
      <Link href="/gioi-thieu" className="mt-6 text-center text-xs text-slate-500">Giới thiệu phần mềm · Team Cối xay – THPT Minh Quang</Link>
    </main>
  );
}
