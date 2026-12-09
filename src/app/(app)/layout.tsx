import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { MENU } from "@/lib/menu";
import { MenuTrai } from "@/components/menu-trai";
import { MenuChinh } from "@/components/menu-chinh";

export default async function BoCucUngDung({ children }: { children: React.ReactNode }) {
  const p = await batBuocDangNhap();
  const muc = MENU.filter((m) => !m.vaiTro || p.vaiTro.some((v) => m.vaiTro!.includes(v.vaiTro)));
  return (
    <div className="min-h-dvh">
      <header className="bg-doan text-white print:hidden">
        <div className="mx-auto max-w-5xl px-4 pt-3 pb-3 sm:pb-0">
          <div className="flex items-center justify-between gap-3 sm:items-start">
            <MenuTrai muc={muc} tieuDe={p.truong.ten} phuDe={`${p.nguoiDung.hoTen} · ${p.truong.ma}`} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-base font-bold">{p.truong.ten}{p.truong.laGiaLap && <span className="ml-2 rounded bg-amber-400 px-1.5 text-xs text-slate-900">Giả lập</span>}</div>
              <div className="text-xs text-blue-100">
                {p.namHoc ? `Năm học ${p.namHoc.ten}` : "Chưa có năm học hiện tại"}
              </div>
            </div>
            <div className="hidden shrink-0 text-right text-xs text-blue-100 sm:block">
              <div className="font-semibold text-white">{p.nguoiDung.hoTen}</div>
              <div>{p.truong.ma} · {p.nguoiDung.tenDangNhap}</div>
            </div>
          </div>
          <div className="mt-3 hidden sm:block"><MenuChinh muc={muc} /></div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-5 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
