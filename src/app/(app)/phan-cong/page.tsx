import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachPhanCong, danhSachTuanNhap, tuanMacDinh } from "@/lib/services/cham-diem";
import { danhSachLop } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonTuan } from "@/components/chon-tuan";
import { hdDoiPhanCong, hdSinhPhanCong } from "@/app/actions/cham-diem";

export const metadata: Metadata = { title: "Phân công cờ đỏ" };

export default async function TrangPhanCong({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "CO_DO", "QUAN_TRI_TRUONG", "BGH")) return <p className="the text-sm">Bạn không có quyền xem phân công.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const ds = await danhSachTuanNhap(p);
  if (ds.length === 0) return <p className="the text-sm">Chưa có tuần nào. <Link className="text-doan" href="/cau-hinh/tuan">Tạo tuần</Link></p>;
  const { tuan } = await searchParams;
  const chon = ds.find((t) => t.id === tuan) ?? tuanMacDinh(ds)!;
  const sua = coVaiTro(p, "PHU_TRACH") && chon.trangThai === "MO";
  const [pc, lop] = await Promise.all([danhSachPhanCong(p, chon.id), danhSachLop(p, true)]);
  return (
    <div className="space-y-3">
      <div className="the space-y-2">
        <h1 className="text-lg font-bold">Phân công cờ đỏ</h1>
        <ChonTuan ds={ds} chon={chon.id} />
        {sua && (
          <FormHanhDong action={hdSinhPhanCong} xacNhan={pc.length ? "Phân công hiện tại của tuần này (kể cả sửa tay) sẽ bị thay. Tiếp tục?" : undefined}>
            <input type="hidden" name="tuanId" value={chon.id} />
            <NutGui>{pc.length ? "Phân công lại (xoay vòng)" : "Phân công xoay vòng"}</NutGui>
            <p className="mt-1 text-xs text-slate-500">Mỗi lớp chấm một lớp khác, đổi vòng theo số tuần; không lớp nào tự chấm mình.</p>
          </FormHanhDong>
        )}
      </div>
      <section className="the p-0">
        <div className="px-4 pt-3 font-bold">Lớp bị chấm ← lớp chấm ({pc.length})</div>
        <ul className="divide-y divide-slate-100">
          {pc.map((x) => (
            <li key={x.id} className="px-4 py-2 text-sm">
              <b>{x.tenLopBiCham}</b> ← {x.tenLopCham}
              {x.loai === "SUA_TAY" && <span className="huy-hieu ml-2 bg-amber-100 text-amber-800" title={x.lyDo ?? ""}>Sửa tay: {x.lyDo}</span>}
              {sua && (
                <details>
                  <summary className="cursor-pointer text-xs text-doan">Đổi lớp chấm</summary>
                  <FormHanhDong action={hdDoiPhanCong} className="mt-1 grid gap-2 sm:grid-cols-[8rem_1fr_auto] sm:items-end">
                    <input type="hidden" name="tuanId" value={chon.id} /><input type="hidden" name="lopBiChamId" value={x.lopBiChamId} />
                    <select name="lopChamId" className="o-nhap" defaultValue={x.lopChamId}>
                      <option value="">— Không ai chấm —</option>
                      {lop.filter((l) => l.id !== x.lopBiChamId).map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
                    </select>
                    <input name="lyDo" className="o-nhap" placeholder="Lý do (bắt buộc)" required maxLength={500} />
                    <NutGui className="nut-phu nut-nho">Lưu</NutGui>
                  </FormHanhDong>
                </details>
              )}
            </li>
          ))}
          {pc.length === 0 && <li className="px-4 py-4 text-sm text-slate-400">Tuần này chưa phân công.</li>}
        </ul>
      </section>
    </div>
  );
}
