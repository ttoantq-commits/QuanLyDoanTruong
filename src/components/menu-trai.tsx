"use client";
// Menu ☰ trượt từ cạnh trái (điện thoại). Trên máy tính dùng menu ngang ở đầu trang.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { mucDangMo, type MucMenu } from "@/lib/menu";
import { BieuTuongIcon } from "@/components/bieu-tuong";
import { hanhDongDangXuat } from "@/app/actions/xac-thuc";


export function MenuTrai({ muc, tieuDe, phuDe }: { muc: MucMenu[]; tieuDe: string; phuDe: string }) {
  const d = usePathname();
  const [mo, setMo] = useState(false);
  const hienTai = mucDangMo(muc, d);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMo(false), [d]);
  useEffect(() => {
    document.body.style.overflow = mo ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mo]);
  return (
    <>
      <button type="button" onClick={() => setMo(true)} aria-label="Mở menu" aria-expanded={mo}
        className="-ml-2 mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-white/10 sm:hidden">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
      </button>
      <div className={`fixed inset-0 z-50 sm:hidden ${mo ? "" : "pointer-events-none"}`} aria-hidden={!mo}>
        <div onClick={() => setMo(false)} className={`absolute inset-0 bg-slate-900/50 transition-opacity ${mo ? "opacity-100" : "opacity-0"}`} />
        <aside className={`absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white text-slate-800 shadow-xl transition-transform duration-200 ${mo ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="bg-doan px-4 pb-4 pt-[calc(1rem+env(safe-area-inset-top))] text-white">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-bold">{tieuDe}</div>
                <div className="truncate text-xs text-blue-100">{phuDe}</div>
              </div>
              <button type="button" onClick={() => setMo(false)} aria-label="Đóng menu" className="-mr-2 flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/10">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
          </div>
          <nav className="flex-1 overflow-y-auto p-2">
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
          <form action={hanhDongDangXuat} className="border-t border-slate-200 p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-[15px] font-medium text-red-700 hover:bg-red-50">
              <BieuTuongIcon ten="thoat" />Đăng xuất
            </button>
          </form>
        </aside>
      </div>
    </>
  );
}
