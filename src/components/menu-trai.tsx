"use client";
// Menu ☰ bên trái. Điện thoại: trượt ra khi bấm ☰. Màn hình rộng (≥1024px): hiện sẵn, bấm ☰ để ẩn/hiện (ghi nhớ trong trình duyệt).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { mucDangMo, type MucMenu } from "@/lib/menu";
import { BieuTuongIcon } from "@/components/bieu-tuong";
import { hanhDongDangXuat } from "@/app/actions/xac-thuc";
import { CoChu } from "@/components/co-chu";


export function MenuTrai({ muc, tieuDe, phuDe, coQtht = false }: { muc: MucMenu[]; tieuDe: string; phuDe: string; coQtht?: boolean }) {
  const d = usePathname();
  const [mo, setMo] = useState(false);
  const hienTai = mucDangMo(muc, d);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMo(false), [d]);
  useEffect(() => {
    document.body.style.overflow = mo ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mo]);
  const bam = () => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      const an = document.documentElement.classList.toggle("an-menu");
      try { localStorage.setItem("an-menu", an ? "1" : "0"); } catch {}
    } else setMo(true);
  };
  const dong = () => {
    if (window.matchMedia("(min-width: 1024px)").matches) bam(); else setMo(false);
  };
  return (
    <>
      <button type="button" onClick={bam} aria-label="Mở menu" aria-expanded={mo}
        className="nut-menu-dau -ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-white/10">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
      </button>
      <div className={`pointer-events-none fixed inset-0 z-50 print:hidden ${mo ? "menu-mo" : ""}`}>
        <div onClick={() => setMo(false)} className={`menu-phu absolute inset-0 bg-slate-900/50 transition-opacity ${mo ? "pointer-events-auto opacity-100" : "opacity-0"}`} />
        <aside className="menu-doc pointer-events-auto absolute inset-y-0 left-0 flex w-80 max-w-[88vw] flex-col bg-white text-slate-800 shadow-xl lg:shadow-none">
          <div className="bg-doan pt-[env(safe-area-inset-top)] text-white">
            <div className="flex h-14 items-center gap-3 px-4">
              <button type="button" onClick={dong} aria-label="Ẩn menu"
                className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-white/10">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              <Link href="/tong-quan" onClick={() => setMo(false)} className="min-w-0 hover:opacity-90" title="Về trang chủ">
                <div className="text-sm font-bold leading-4 sm:text-base sm:leading-5" title={tieuDe}>{tieuDe}</div>
                <div className="truncate text-xs leading-4 text-blue-100">{phuDe}</div>
              </Link>
            </div>
          </div>
          <nav className="flex-1 overflow-y-auto p-2 lg:border-r lg:border-slate-200">
            {muc.map((m, i) => (
              <div key={m.href}>
                {!m.nhom && muc[i - 1]?.nhom && <hr className="my-2 border-slate-200" />}
                {m.nhom && m.nhom !== muc[i - 1]?.nhom && (
                  <div className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">{m.nhom}</div>
                )}
                <Link href={m.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium ${hienTai === m.href ? "bg-blue-50 text-doan" : "hover:bg-slate-50"}`}>
                  <BieuTuongIcon ten={m.bieuTuong} />{m.ten}
                </Link>
              </div>
            ))}
          </nav>
          <form action={hanhDongDangXuat} className="border-t border-slate-200 p-2 lg:border-r pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
            {coQtht && (
              <Link href="/he-thong" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium text-slate-800 hover:bg-slate-50">
                <BieuTuongIcon ten="khoa" />Quản trị hệ thống
              </Link>
            )}
            <CoChu />
            <Link href="/doi-mat-khau"
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium ${d === "/doi-mat-khau" ? "bg-blue-50 text-doan" : "hover:bg-slate-50"}`}>
              <BieuTuongIcon ten="khoa" />Đổi mật khẩu
            </Link>
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-[15px] font-medium text-red-700 hover:bg-red-50">
              <BieuTuongIcon ten="thoat" />Đăng xuất
            </button>
          </form>
        </aside>
      </div>
    </>
  );
}
