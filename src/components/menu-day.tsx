"use client";
// Thanh tab ở đáy màn hình cho điện thoại + bảng "Thêm" trượt từ dưới lên.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { MucMenu } from "@/lib/menu";
import { BieuTuongIcon } from "@/components/bieu-tuong";
import { hanhDongDangXuat } from "@/app/actions/xac-thuc";

const dangMo = (d: string, href: string) => d === href || d.startsWith(href + "/");

export function MenuDay({ chinh, them }: { chinh: MucMenu[]; them: MucMenu[] }) {
  const d = usePathname();
  const [mo, setMo] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMo(false), [d]);
  const themDangMo = them.some((m) => dangMo(d, m.href));
  const O = "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium";
  return (
    <>
      {mo && (
        <div className="fixed inset-0 z-40 sm:hidden" onClick={() => setMo(false)}>
          <div className="absolute inset-0 bg-slate-900/40" />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-4 pb-[calc(5rem+env(safe-area-inset-bottom))] shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300" />
            <div className="grid grid-cols-3 gap-2">
              {them.map((m) => (
                <Link key={m.href} href={m.href}
                  className={`flex flex-col items-center gap-1 rounded-xl p-3 text-center text-xs font-medium ${dangMo(d, m.href) ? "bg-blue-50 text-doan" : "bg-slate-50 text-slate-700"}`}>
                  <BieuTuongIcon ten={m.bieuTuong} />{m.ten}
                </Link>
              ))}
              <form action={hanhDongDangXuat} className="contents">
                <button className="flex flex-col items-center gap-1 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">
                  <BieuTuongIcon ten="thoat" />Đăng xuất
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-50 flex border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        {chinh.map((m) => (
          <Link key={m.href} href={m.href} className={`${O} ${dangMo(d, m.href) ? "text-doan" : "text-slate-500"}`}>
            <BieuTuongIcon ten={m.bieuTuong} />{m.tenNgan ?? m.ten}
          </Link>
        ))}
        {them.length > 0 && (
          <button type="button" onClick={() => setMo(!mo)} className={`${O} ${mo || themDangMo ? "text-doan" : "text-slate-500"}`} aria-expanded={mo}>
            <BieuTuongIcon ten="them" />Thêm
          </button>
        )}
      </nav>
    </>
  );
}
