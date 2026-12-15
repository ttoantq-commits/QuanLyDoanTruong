import Link from "next/link";
import { TaiLaiKhiQuayLai } from "@/components/tai-lai-khi-quay-lai";
import { batBuocDangNhap, layPhienQtht } from "@/lib/auth/phien-hien-tai";
import { MENU } from "@/lib/menu";
import { MenuTrai } from "@/components/menu-trai";
import { ChuongThongBao } from "@/components/chuong-thong-bao";
import { tenDonViDoan } from "@/lib/services/thong-tin-truong";
import { canBoSungEmail } from "@/lib/services/dong-bo-sheet";
import { redirect } from "next/navigation";
import { SCRIPT_CO_CHU } from "@/lib/co-chu";
import { CoChu } from "@/components/co-chu";

export default async function BoCucUngDung({ children }: { children: React.ReactNode }) {
  const p = await batBuocDangNhap();
  if (await canBoSungEmail(p)) redirect("/bo-sung-email");
  const tenDoan = await tenDonViDoan(p);
  const muc = MENU.filter((m) => (!m.vaiTro || p.vaiTro.some((v) => m.vaiTro!.includes(v.vaiTro))) && !(m.anVoi && p.vaiTro.some((v) => m.anVoi!.includes(v.vaiTro))));
  return (
    <div className="khung-app min-h-dvh">
      <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("an-menu")==="1")document.documentElement.classList.add("an-menu")}catch(e){}` + SCRIPT_CO_CHU }} />
      <header className="sticky top-0 z-40 bg-doan text-white shadow-sm print:hidden">
        <div className="px-4">
          <div className="flex h-14 items-center justify-between gap-3">
            <MenuTrai muc={muc} coQtht={!!(await layPhienQtht())} tieuDe={tenDoan} phuDe={p.namHoc ? `Năm học ${p.namHoc.ten}` : "Chưa có năm học hiện tại"} />
            <Link href="/tong-quan" title="Về trang chủ" className="ten-dau min-w-0 flex-1 hover:opacity-90">
              <div className="text-sm font-bold leading-4 sm:text-base sm:leading-5 lg:truncate">{tenDoan}{p.truong.laGiaLap && <span className="ml-2 rounded bg-amber-400 px-1.5 text-xs text-slate-900">Giả lập</span>}</div>
              <div className="text-xs leading-4 text-blue-100">
                {p.namHoc ? `Năm học ${p.namHoc.ten}` : "Chưa có năm học hiện tại"}
              </div>
            </Link>
            <CoChu />
            <ChuongThongBao />
            <Link href="/tai-khoan-cua-toi" title="Thông tin cá nhân, đổi mật khẩu" className="hidden shrink-0 rounded-lg px-2 py-1 text-right text-xs text-blue-100 hover:bg-white/10 sm:block">
              <div className="font-semibold text-white">{p.nguoiDung.hoTen}</div>
              <div>{p.nguoiDung.tenDangNhap}</div>
            </Link>
          </div>
        </div>
      </header>
      <TaiLaiKhiQuayLai />
      <main className="noi-dung mx-auto max-w-6xl px-4 py-5 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
