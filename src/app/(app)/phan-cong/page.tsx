import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachPhanCong, danhSachTuanNhap, tuanMacDinh } from "@/lib/services/cham-diem";
import { danhSachLop } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonTuan } from "@/components/chon-tuan";
import { hdDoiPhanCong, hdKhoaPhanCong, hdSinhPhanCong } from "@/app/actions/cham-diem";
import { Icon } from "@/components/bieu-tuong";

export const metadata: Metadata = { title: "Phân công cờ đỏ" };

export default async function TrangPhanCong({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "CO_DO", "QUAN_TRI_TRUONG", "BGH")) return <p className="the text-sm">Bạn không có quyền xem phân công.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const ds = await danhSachTuanNhap(p);
  if (ds.length === 0) return <p className="the text-sm">Chưa có tuần nào. <Link className="text-doan" href="/cau-hinh/tuan">Tạo tuần</Link></p>;
  const { tuan } = await searchParams;
  const chon = ds.find((t) => t.id === tuan) ?? tuanMacDinh(ds)!;
  const quyen = coVaiTro(p, "PHU_TRACH");
  const sua = quyen && chon.trangThai === "MO" && !chon.pcKhoa;
  const [pc, lop] = await Promise.all([danhSachPhanCong(p, chon.id), danhSachLop(p, true)]);
  return (
    <div className="space-y-3">
      <div className="the space-y-3">
        <h1 className="text-lg font-bold">Phân công cờ đỏ</h1>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <div className="min-w-0 lg:min-w-[20rem] lg:flex-1"><ChonTuan ds={ds} chon={chon.id} /></div>
        {quyen && (
          <FormHanhDong action={hdKhoaPhanCong} className="flex flex-wrap items-end gap-2"
            xacNhan={chon.pcKhoa ? "Mở khóa phân công? Sau đó có thể phân công lại hoặc sửa tay." : "Khóa phân công? Tuần chưa có phân công sẽ được tự xoay vòng rồi khóa."}>
            <input type="hidden" name="tuanId" value={chon.id} />
            <input type="hidden" name="khoa" value={chon.pcKhoa ? "0" : "1"} />
            <select name="phamVi" className="o-nhap w-auto" defaultValue="TUAN" aria-label="Phạm vi khóa">
              <option value="TUAN">{chon.ten}</option>
              <option value="HK1">Học kỳ 1</option>
              <option value="HK2">Học kỳ 2</option>
              <option value="NAM">Cả năm học</option>
            </select>
            <NutGui className={chon.pcKhoa ? "nut-phu" : "nut-chinh"}>{chon.pcKhoa ? <><Icon ten="mo-khoa" /> Mở khóa phân công</> : <><Icon ten="khoa" /> Khóa phân công</>}</NutGui>
          </FormHanhDong>
        )}
        {sua && (
          <FormHanhDong action={hdSinhPhanCong} className="flex flex-wrap items-end gap-2"
            xacNhan="Phân công cũ (kể cả sửa tay) của các tuần được chọn sẽ bị thay. Tuần đã chốt giữ nguyên. Tiếp tục?">
            <input type="hidden" name="tuanId" value={chon.id} />
            <select name="phamVi" className="o-nhap w-auto" aria-label="Phân công cho" defaultValue={pc.length ? "TUAN" : "NAM"}>
                <option value="TUAN">{chon.ten} (tuần đang chọn)</option>
                <option value="HK1">Học kỳ 1</option>
                <option value="HK2">Học kỳ 2</option>
                <option value="NAM">Cả năm học</option>
              </select>
            <NutGui>Phân công xoay vòng</NutGui>
          </FormHanhDong>
        )}
        </div>
        {chon.pcKhoa && <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm"><Icon ten="khoa" /> Phân công {chon.ten} đã khóa: không phân công lại hay sửa tay được.</p>}
        {sua && <p className="text-xs text-slate-500">Xoay vòng: tuần 1 lớp kiểm tra lớp liền sau (10A1 › 10A2 … 12C6 › 10A1), tuần 2 cách 2 lớp, …; không lớp nào tự kiểm tra. Tuần đã chốt/khóa không bị thay.</p>}
      </div>
      {(() => {
        const trung = [...new Set(pc.map((x) => x.tenLopCham).filter((t, i, a) => a.indexOf(t) !== i))];
        return trung.length > 0 && (
          <p className="the border-amber-300 bg-amber-50 text-sm text-amber-800">
            <Icon ten="canh-bao" /> Cờ đỏ lớp {trung.join(", ")} đang kiểm tra hơn 1 lớp. Hãy đổi lại để mỗi lớp cờ đỏ chỉ kiểm tra 1 lớp.
          </p>
        );
      })()}
      <section className="the p-0">
        <div className="grid grid-cols-2 gap-3 px-4 pt-3 text-sm font-bold"><span>Cờ đỏ lớp</span><span>› Chấm điểm lớp</span></div>
        <ul className="divide-y divide-slate-100">
          {pc.map((x) => (
            <li key={x.id} className="relative px-4 py-2 text-sm">
              <div className="grid grid-cols-2 gap-3 pr-12"><b>{x.tenLopCham}</b><span>› <b>{x.tenLopBiCham}</b></span></div>
              {x.loai === "SUA_TAY" && <span className="huy-hieu ml-2 bg-amber-100 text-amber-800" title={x.lyDo ?? ""}>Sửa tay: {x.lyDo}</span>}
              {sua && (
                <details name="sua">
                  <summary className="sua absolute right-4 top-2 cursor-pointer list-none text-sm text-doan [&::-webkit-details-marker]:hidden">Đổi</summary>
                  <FormHanhDong action={hdDoiPhanCong} className="mt-2 grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
                    <input type="hidden" name="tuanId" value={chon.id} /><input type="hidden" name="lopBiChamId" value={x.lopBiChamId} />
                    <select name="lopChamId" className="o-nhap" defaultValue={x.lopChamId}>
                      <option value="">— Không ai chấm —</option>
                      {lop.filter((l) => l.id !== x.lopBiChamId).map((l) => {
                        const dang = pc.find((y) => y.lopChamId === l.id && y.id !== x.id);
                        return <option key={l.id} value={l.id} disabled={!!dang}>{l.ten}{dang ? ` (đang kiểm tra ${dang.tenLopBiCham})` : ""}</option>;
                      })}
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
