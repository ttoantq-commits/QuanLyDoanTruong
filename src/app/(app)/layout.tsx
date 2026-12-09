import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { MENU } from "@/lib/menu";
import { MenuChinh } from "@/components/menu-chinh";

export default async function BoCucUngDung({ children }: { children: React.ReactNode }) {
  const p = await batBuocDangNhap();
  const muc = MENU.filter((m) => !m.vaiTro || p.vaiTro.some((v) => m.vaiTro!.includes(v.vaiTro)));
  return (
    <div className="min-h-dvh">
      <header className="bg-doan text-white">
        <div className="mx-auto max-w-5xl px-4 pt-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-base font-bold">{p.truong.ten}{p.truong.laGiaLap && <span className="ml-2 rounded bg-amber-400 px-1.5 text-xs text-slate-900">Giả lập</span>}</div>
              <div className="text-xs text-blue-100">
                {p.namHoc ? `Năm học ${p.namHoc.ten}` : "Chưa có năm học hiện tại"}
              </div>
            </div>
            <div className="shrink-0 text-right text-xs text-blue-100">
              <div className="font-semibold text-white">{p.nguoiDung.hoTen}</div>
              <div>{p.truong.ma} · {p.nguoiDung.tenDangNhap}</div>
            </div>
          </div>
          <div className="mt-3"><MenuChinh muc={muc} /></div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-5">{children}</main>
    </div>
  );
}
