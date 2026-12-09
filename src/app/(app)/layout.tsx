import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { MENU } from "@/lib/menu";
import { MenuTrai } from "@/components/menu-trai";
import { ChuongThongBao } from "@/components/chuong-thong-bao";

export default async function BoCucUngDung({ children }: { children: React.ReactNode }) {
  const p = await batBuocDangNhap();
  const muc = MENU.filter((m) => !m.vaiTro || p.vaiTro.some((v) => m.vaiTro!.includes(v.vaiTro)));
  return (
    <div className="khung-app min-h-dvh">
      <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("an-menu")==="1")document.documentElement.classList.add("an-menu")}catch(e){}` }} />
      <header className="bg-doan text-white print:hidden">
        <div className="px-4">
          <div className="flex h-16 items-center justify-between gap-3">
            <MenuTrai muc={muc} tieuDe={p.truong.ten} phuDe={p.namHoc ? `Năm học ${p.namHoc.ten}` : "Chưa có năm học hiện tại"} />
            <div className="ten-dau min-w-0 flex-1">
              <div className="truncate text-base font-bold">{p.truong.ten}{p.truong.laGiaLap && <span className="ml-2 rounded bg-amber-400 px-1.5 text-xs text-slate-900">Giả lập</span>}</div>
              <div className="text-xs text-blue-100">
                {p.namHoc ? `Năm học ${p.namHoc.ten}` : "Chưa có năm học hiện tại"}
              </div>
            </div>
            <ChuongThongBao />
            <Link href="/tai-khoan-cua-toi" title="Thông tin cá nhân, đổi mật khẩu" className="hidden shrink-0 rounded-lg px-2 py-1 text-right text-xs text-blue-100 hover:bg-white/10 sm:block">
              <div className="font-semibold text-white">{p.nguoiDung.hoTen}</div>
              <div>{p.nguoiDung.tenDangNhap}</div>
            </Link>
          </div>
        </div>
      </header>
      <main className="noi-dung mx-auto max-w-5xl px-4 py-5 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
