// Khối Chốt / Mở chốt tuần trên trang Nhập điểm (server component).
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdChotTuan, hdDeNghiMoChot, hdRutMoChot, hdXuLyMoChot } from "@/app/actions/cham-diem";
import type { TrangThaiChot } from "@/lib/services/chot-tuan";
import { gioVN } from "@/lib/dinh-dang";

export function KhoiChotTuan({ tuanId, tenTuan, tt, soChua }: { tuanId: string; tenTuan: string; tt: TrangThaiChot; soChua: number }) {
  const yc = tt.yeuCau;
  return (
    <div id="chot-tuan" className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
      {tt.trangThai === "MO" ? (
        <>
          <div className="font-semibold">Chốt kết quả {tenTuan.toLowerCase()}</div>
          {tt.lanMoGanNhat && (
            <p className="text-amber-800">Đã mở chốt lúc {gioVN(tt.lanMoGanNhat.luc)} ({tt.lanMoGanNhat.nguoiDeNghi} đề nghị{tt.lanMoGanNhat.nguoiXacNhan ? `, ${tt.lanMoGanNhat.nguoiXacNhan} xác nhận` : ""}): {tt.lanMoGanNhat.lyDo}. Sửa xong hãy chốt lại.</p>
          )}
          <p className="text-slate-600">Sau khi chốt, không ai sửa được điểm và ghi nhận của tuần này. {soChua > 0 && <b className="text-amber-700">Còn {soChua} lớp chưa có điểm.</b>}</p>
          {tt.duocChot && (
            <FormHanhDong action={hdChotTuan} xacNhan={`Chốt kết quả ${tenTuan}? Sau khi chốt, muốn sửa phải có người thứ hai xác nhận mở chốt.`}>
              <input type="hidden" name="tuanId" value={tuanId} />
              <NutGui className="nut-chinh">🔒 Chốt tuần</NutGui>
            </FormHanhDong>
          )}
        </>
      ) : (
        <>
          <div className="font-semibold">🔒 {tenTuan} đã chốt{tt.phienBan && <span className="font-normal text-slate-600"> · {tt.phienBan.nguoiChot}, {gioVN(tt.phienBan.chotLuc)}{tt.phienBan.so > 1 ? ` (lần ${tt.phienBan.so})` : ""}</span>}</div>
          {yc ? (
            <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p><b>{yc.nguoiDeNghi}</b> ({yc.vaiTroDeNghi}) đề nghị mở chốt lúc {gioVN(yc.deNghiLuc)}.<br />Lý do: {yc.lyDo}</p>
              {yc.toiXacNhanDuoc && (
                <div className="flex flex-wrap gap-2">
                  <FormHanhDong action={hdXuLyMoChot} className="inline" xacNhan={`Đồng ý mở chốt ${tenTuan}?`}>
                    <input type="hidden" name="id" value={yc.id} /><input type="hidden" name="dongY" value="1" />
                    <NutGui className="nut-chinh nut-nho">Đồng ý mở chốt</NutGui>
                  </FormHanhDong>
                  <FormHanhDong action={hdXuLyMoChot} className="inline" xacNhan="Từ chối đề nghị mở chốt?">
                    <input type="hidden" name="id" value={yc.id} /><input type="hidden" name="dongY" value="0" />
                    <NutGui className="nut-phu nut-nho">Từ chối</NutGui>
                  </FormHanhDong>
                </div>
              )}
              {yc.laCuaToi && (
                <FormHanhDong action={hdRutMoChot}>
                  <input type="hidden" name="id" value={yc.id} />
                  <span className="text-slate-600">Đang chờ người có vai trò còn lại xác nhận. </span>
                  <NutGui className="nut-phu nut-nho">Rút lại đề nghị</NutGui>
                </FormHanhDong>
              )}
              {!yc.toiXacNhanDuoc && !yc.laCuaToi && <p className="text-slate-600">Đang chờ xác nhận.</p>}
            </div>
          ) : tt.duocChot && (
            <details>
              <summary className="cursor-pointer text-doan">Đề nghị mở chốt để sửa điểm</summary>
              <FormHanhDong action={hdDeNghiMoChot} className="mt-2 space-y-2">
                <input type="hidden" name="tuanId" value={tuanId} />
                <textarea name="lyDo" required minLength={5} maxLength={500} rows={2} className="o-nhap w-full" placeholder="Lý do mở chốt (ít nhất 5 ký tự)" />
                <p className="text-xs text-slate-500">Cần một người khác có vai trò còn lại (Phụ trách thi đua ↔ Đoàn trường) đồng ý thì tuần mới mở.</p>
                <NutGui className="nut-phu nut-nho">Gửi đề nghị</NutGui>
              </FormHanhDong>
            </details>
          )}
        </>
      )}
    </div>
  );
}
