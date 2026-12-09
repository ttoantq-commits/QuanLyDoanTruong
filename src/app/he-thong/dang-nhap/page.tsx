import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { layPhienQtht } from "@/lib/auth/phien-hien-tai";
import { FormDangNhapQtht } from "./form";

export const metadata: Metadata = { title: "Quản trị hệ thống" };

export default async function TrangDangNhapQtht() {
  if (await layPhienQtht()) redirect("/he-thong");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <h1 className="mb-1 text-center text-xl font-bold">Quản trị hệ thống</h1>
      <p className="mb-6 text-center text-sm text-slate-500">Trang dành riêng cho người quản lý danh sách trường</p>
      <div className="the"><FormDangNhapQtht /></div>
    </main>
  );
}
