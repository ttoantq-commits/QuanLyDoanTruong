import type { Metadata } from "next";
import { NutXoa } from "@/components/nut-xoa";
import { hdXoaTieuChi } from "@/app/actions/cau-hinh";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachTieuChi } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdDungTieuChi, hdLuuTieuChi, hdNhapNhieuTieuChi } from "@/app/actions/cau-hinh";
import { diemVN } from "@/lib/dinh-dang";
import { layCoDoGapDoi, layDiemGoc, layDiemGocTach } from "@/lib/services/cham-diem";
import { hdLuuCoDoGapDoi, hdLuuDiemGoc } from "@/app/actions/cham-diem";
import { KhungGapDoi } from "@/components/khung-gap-doi";
import { TEN_PHAN, type TieuChi } from "@/lib/services/nam-hoc";

export const metadata: Metadata = { title: "Barem chấm" };

function OTieuChi({ t, sttGoiY, phan }: { t?: TieuChi; sttGoiY?: number; phan: string }) {
  return (
    <>
      {t && <input type="hidden" name="id" value={t.id} />}
      <input type="hidden" name="phan" value={phan} />
      <div className="grid gap-3 sm:grid-cols-[5rem_1fr_7rem] lg:grid-cols-[4.5rem_minmax(0,1.3fr)_minmax(0,2fr)_6.5rem_minmax(0,1fr)] lg:items-start">
        <div><label className="nhan">STT</label><input name="stt" className="o-nhap" inputMode="numeric" required defaultValue={t?.stt ?? sttGoiY} /></div>
        <div><label className="nhan">Tên tiêu chí</label><input name="ten" className="o-nhap" required maxLength={300} defaultValue={t?.ten} /></div>
        <div className="sm:col-span-3 sm:row-start-2 lg:col-span-1 lg:col-start-3 lg:row-start-1"><label className="nhan">Nội dung tiêu chí</label><textarea name="noiDung" rows={1} className="o-nhap min-h-[2.9rem]" maxLength={3000} defaultValue={t?.noiDung ?? ""} /></div>
        <div className="sm:col-start-3 sm:row-start-1 lg:col-start-4"><label className="nhan">Điểm (±)</label><input name="diem" className="o-nhap" inputMode="decimal" required placeholder="-2 hoặc 5" defaultValue={t ? diemVN(t.diem) : ""} /></div>
        <div className="sm:col-span-3 lg:col-span-1 lg:col-start-5 lg:row-start-1"><label className="nhan">Ghi chú</label><input name="ghiChu" className="o-nhap" maxLength={1000} defaultValue={t?.ghiChu ?? ""} /></div>
      </div>
    </>
  );
}

export default async function TrangTieuChi() {
  const p = await batBuocDangNhap();
  if (!p.namHoc) return null;
  const suaTc = coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG");
  const [ds, diemGoc, gapDoi, goc] = await Promise.all([danhSachTieuChi(p), layDiemGoc(p), layCoDoGapDoi(p), layDiemGocTach(p)]);
  return (
    <div className="space-y-4">
      <KhungGapDoi bat={gapDoi}>
        {suaTc && (
          <FormHanhDong action={hdLuuCoDoGapDoi} xacNhan={gapDoi ? "TẮT trừ gấp đôi? Cờ đỏ vi phạm sẽ bị trừ như học sinh bình thường." : "BẬT trừ gấp đôi? Từ giờ cờ đỏ vi phạm lỗi trừ điểm sẽ bị trừ ×2."}>
            <input type="hidden" name="bat" value={gapDoi ? "0" : "1"} />
            <NutGui className={gapDoi ? "nut-phu" : "nut-chinh"}>{gapDoi ? "Tắt" : "Bật trừ gấp đôi"}</NutGui>
          </FormHanhDong>
        )}
      </KhungGapDoi>
      <details className="the">
        <summary className="cursor-pointer font-bold">Điểm gốc mỗi tuần: <span className="text-doan">{diemVN(diemGoc)}</span> <span className="text-sm font-normal text-slate-500">(Nền nếp {diemVN(goc.nenNep)} · Học tập {diemVN(goc.hocTap)})</span></summary>
        <p className="my-2 text-xs text-slate-500">Điểm tuần = điểm gốc (nền nếp + học tập) + điểm ghi nhận trong tuần. Đổi điểm gốc không làm thay đổi điểm đã lưu.</p>
        {suaTc ? (
          <FormHanhDong action={hdLuuDiemGoc} className="flex flex-wrap items-end gap-3">
            <div className="w-32"><label className="nhan">Nền nếp</label><input name="nenNep" className="o-nhap" inputMode="decimal" required defaultValue={diemVN(goc.nenNep)} /></div>
            <div className="w-32"><label className="nhan">Học tập</label><input name="hocTap" className="o-nhap" inputMode="decimal" required defaultValue={diemVN(goc.hocTap)} /></div>
            <NutGui className="nut-phu">Lưu</NutGui>
          </FormHanhDong>
        ) : <p className="text-sm">Nền nếp <b>{diemVN(goc.nenNep)}</b> · Học tập <b>{diemVN(goc.hocTap)}</b></p>}
      </details>
      <section className="the">
        <h2 className="font-bold">Barem chấm năm học {p.namHoc.ten}</h2>
        <p className="mb-2 text-xs text-slate-500">
          Điểm âm là trừ, điểm dương là cộng. Năm học này {p.namHoc.cheDoCham === "THEO_TIEU_CHI" ? "chấm theo tiêu chí" : "đang nhập tổng điểm (tiêu chí chỉ để tham khảo)"}.
        </p>
        {(["NEN_NEP", "HOC_TAP"] as const).map((ph) => (
          <div key={ph} className="mt-4 border-t border-slate-100 pt-3">
            <h3 className="mb-1 font-bold text-doan">{ph === "NEN_NEP" ? "I. Nền nếp" : "II. Học tập"}</h3>
        <div className="rounded-lg border border-slate-200">
          <div className="hidden grid-cols-[3rem_minmax(10rem,1.2fr)_minmax(0,2fr)_5rem_minmax(0,1fr)] gap-3 border-b border-slate-200 py-2 pl-3 pr-14 text-xs font-semibold text-slate-500 sm:grid">
            <span>STT</span><span>Tên tiêu chí</span><span>Nội dung</span><span className="text-right">Điểm</span><span>Ghi chú</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {ds.filter((t) => t.phan === ph).map((t) => (
              <li key={t.id} className={`relative py-2 pl-3 pr-14 text-sm ${t.dangDung ? "" : "text-slate-400"}`}>
                <div className="grid grid-cols-[2rem_1fr_4rem] gap-3 sm:grid-cols-[3rem_minmax(10rem,1.2fr)_minmax(0,2fr)_5rem_minmax(0,1fr)]">
                  <span>{t.stt}</span>
                  <span className="font-medium">{t.ten}{!t.dangDung && <span className="huy-hieu ml-1 bg-slate-200">Ngừng</span>}</span>
                  <span className="hidden whitespace-pre-line text-xs sm:block">{t.noiDung}</span>
                  <span className={`text-right font-semibold ${Number(t.diem) < 0 ? "text-red-700" : "text-green-700"}`}>{Number(t.diem) > 0 ? "+" : ""}{diemVN(t.diem)}</span>
                  <span className="hidden text-xs sm:block">{t.ghiChu}</span>
                </div>
                {suaTc && (
                  <details name="sua">
                    <summary className="sua absolute right-4 top-2 cursor-pointer list-none text-sm text-doan [&::-webkit-details-marker]:hidden">Sửa</summary>
                    <FormHanhDong tuLuu action={hdLuuTieuChi} className="mt-2 space-y-3"><OTieuChi t={t} phan={t.phan} /></FormHanhDong>
                    <div className="mt-2 flex flex-wrap items-center gap-4">
                      <FormHanhDong action={hdDungTieuChi}>
                        <input type="hidden" name="id" value={t.id} /><input type="hidden" name="dangDung" value={t.dangDung ? "0" : "1"} />
                        <NutGui className="nut-phu nut-nho">{t.dangDung ? "Ngừng dùng" : "Dùng lại"}</NutGui>
                      </FormHanhDong>
                      <NutXoa action={hdXoaTieuChi} id={t.id} hoi={`Xóa mục "${t.ten}"? Mục đã dùng để chấm sẽ chuyển sang Ngừng.`} />
                    </div>
                  </details>
                )}
              </li>
            ))}
            {ds.filter((t) => t.phan === ph).length === 0 && <li className="py-4 text-center text-sm text-slate-400">Chưa có tiêu chí.</li>}
          </ul>
        </div>
            {suaTc && (
              <div className="mt-2 space-y-2">
                <details className="khoi-tao rounded-lg bg-slate-50 p-3" open={ds.filter((t) => t.phan === ph).length === 0 && ph === "NEN_NEP"}>
                  <summary className="cursor-pointer text-sm font-medium text-doan">+ Thêm tiêu chí {TEN_PHAN[ph].toLowerCase()}</summary>
                  <FormHanhDong action={hdLuuTieuChi} xoaSauKhiXong className="mt-2 space-y-3">
                    <OTieuChi phan={ph} sttGoiY={Math.max(0, ...ds.filter((x) => x.dangDung && x.phan === ph).map((x) => x.stt)) + 1} />
                    <NutGui>Thêm tiêu chí</NutGui>
                  </FormHanhDong>
                </details>
                <details className="khoi-tao rounded-lg bg-slate-50 p-3">
                  <summary className="cursor-pointer text-sm font-medium text-doan">+ Dán nhiều tiêu chí {TEN_PHAN[ph].toLowerCase()} từ Excel</summary>
                  <FormHanhDong action={hdNhapNhieuTieuChi} xoaSauKhiXong className="mt-2 space-y-3">
                    <p className="text-xs text-slate-600">Trong Excel, chọn 5 cột theo thứ tự <b>STT | Tên tiêu chí | Nội dung | Điểm | Ghi chú</b> (không lấy dòng tiêu đề), sao chép rồi dán vào ô dưới. Có lỗi ở bất kỳ dòng nào thì không dòng nào được ghi.</p>
                    <input type="hidden" name="phan" value={ph} />
                    <textarea name="vanBan" rows={6} className="o-nhap font-mono text-xs" required />
                    <NutGui>Nhập</NutGui>
                  </FormHanhDong>
                </details>
              </div>
            )}
          </div>
        ))}
      </section>

    </div>
  );
}
