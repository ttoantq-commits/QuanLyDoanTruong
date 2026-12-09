import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { COOKIE_CHO, googleBat, moKy } from "@/lib/auth/google";
import { FormDangKy } from "./form";
import { Hoac, NutGoogle, TheDangNhap } from "../dang-nhap/the";

export const metadata: Metadata = { title: "Đăng ký trường" };

export default async function TrangDangKy({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  if (await layPhienTruong()) redirect("/tong-quan");
  const { google } = await searchParams;
  const g = google ? moKy<{ email: string; hoTen: string }>((await cookies()).get(COOKIE_CHO)?.value) : null;
  return (
    <main className="mx-auto max-w-sm px-4 py-8">
      <div className="mb-5 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-doan text-2xl font-bold text-white">TĐ</div>
        <h1 className="text-xl font-bold">Thi đua Đoàn trường</h1>
      </div>
      <TheDangNhap dangChon="dang-ky" />
      {google && !g && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Phiên Google đã hết hạn, hãy bấm lại “Đăng ký bằng Google”.</p>}
      <div className="the">
        {googleBat() && !g && <><NutGoogle chu="Đăng ký nhanh bằng Google" /><Hoac /></>}
        <FormDangKy google={g} />
      </div>
    </main>
  );
}
