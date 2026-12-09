import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { SO_TUAN_HK1, danhSachPhanCong, danhSachTuanNhap, tuanMacDinh } from "@/lib/services/cham-diem";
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
      <div className="the space-y-3">
        <h1 className="text-lg font-bold">Phân công cờ đỏ</h1>
        <ChonTuan ds={ds} chon={chon.id} />
        {sua && (
          <FormHanhDong action={hdSinhPhanCong} className="space-y-3"
            xacNhan="Phân công cũ (kể cả sửa tay) của các tuần được chọn sẽ bị thay. Tuần đã chốt giữ nguyên. Tiếp tục?">
            <input type="hidden" name="tuanId" value={chon.id} />
            <div>
              <label className="nhan">Phân công cho</label>
              <select name="phamVi" className="o-nhap" defaultValue={pc.length ? "TUAN" : "NAM"}>
                <option value="TUAN">{chon.ten} (tuần đang chọn)</option>
                <option value="HK1">Học kỳ 1 (tuần 1 – {SO_TUAN_HK1})</option>
                <option value="HK2">Học kỳ 2 (từ tuần {SO_TUAN_HK1 + 1})</option>
                <option value="NAM">Cả năm học</option>
              </select>
            </div>
            <NutGui>Phân công xoay vòng</NutGui>
            <p className="text-xs text-slate-500">Mỗi lớp chấm một lớp khác, đổi vòng theo số tuần; không lớp nào tự chấm mình. Tuần đã chốt không bị thay.</p>
          </FormHanhDong>
        )}
      </div>
      <section className="the p-0">
        <div className="grid grid-cols-2 gap-3 px-4 pt-3 text-sm font-bold"><span>Cờ đỏ lớp</span><span>› Chấm điểm lớp</span></div>
        <ul className="divide-y divide-slate-100">
          {[...pc].sort((a, b) => lop.findIndex((l) => l.id === a.lopChamId) - lop.findIndex((l) => l.id === b.lopChamId)).map((x) => (
            <li key={x.id} className="px-4 py-2 text-sm">
              <div className="grid grid-cols-2 gap-3"><b>{x.tenLopCham}</b><span>› <b>{x.tenLopBiCham}</b></span></div>
              {x.loai === "SUA_TAY" && <span className="huy-hieu ml-2 bg-amber-100 text-amber-800" title={x.lyDo ?? ""}>Sửa tay: {x.lyDo}</span>}
              {sua && (
                <details>
                  <summary className="cursor-pointer text-xs text-doan">Đổi lớp chấm {x.tenLopBiCham}</summary>
                  <FormHanhDong action={hdDoiPhanCong} className="mt-1 grid gap-3 sm:grid-cols-[8rem_1fr_auto] sm:items-end">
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
