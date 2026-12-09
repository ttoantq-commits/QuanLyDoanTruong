import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { MENU, chiaMenuDienThoai } from "@/lib/menu";
import { MenuDay } from "@/components/menu-day";
import { MenuChinh } from "@/components/menu-chinh";

export default async function BoCucUngDung({ children }: { children: React.ReactNode }) {
  const p = await batBuocDangNhap();
  const muc = MENU.filter((m) => !m.vaiTro || p.vaiTro.some((v) => m.vaiTro!.includes(v.vaiTro)));
  const dt = chiaMenuDienThoai(muc, p.vaiTro.map((v) => v.vaiTro));
  return (
    <div className="min-h-dvh">
      <header className="bg-doan text-white">
        <div className="mx-auto max-w-5xl px-4 pt-3 pb-3 sm:pb-0">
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
          <div className="mt-3 hidden sm:block"><MenuChinh muc={muc} /></div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-5 sm:pb-5">{children}</main>
      <MenuDay chinh={dt.chinh} them={dt.them} />
    </div>
  );
}
