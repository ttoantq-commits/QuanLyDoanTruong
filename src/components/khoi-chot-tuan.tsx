// Khối Chốt / Mở chốt tuần trên trang Nhập điểm (server component). Quản trị chốt / mở trực tiếp.
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdChotTuan, hdMoChot } from "@/app/actions/cham-diem";
import type { TrangThaiChot } from "@/lib/services/chot-tuan";
import { gioVN } from "@/lib/dinh-dang";
import { Icon } from "@/components/bieu-tuong";

export function KhoiChotTuan({ tuanId, tenTuan, tt, soChua }: { tuanId: string; tenTuan: string; tt: TrangThaiChot; soChua: number }) {
  return (
    <div id="chot-tuan" className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
      {tt.trangThai === "MO" ? (
        <>
          <div className="font-semibold">Chốt kết quả {tenTuan.toLowerCase()}</div>
          {tt.lanMoGanNhat && (
            <p className="text-amber-800">{tt.lanMoGanNhat.nguoi} đã mở chốt lúc {gioVN(tt.lanMoGanNhat.luc)}: {tt.lanMoGanNhat.lyDo}. Sửa xong hãy chốt lại.</p>
          )}
          <p className="text-slate-600">Sau khi chốt, không ai sửa được điểm và ghi nhận của tuần này. {soChua > 0 && <b className="text-amber-700">Còn {soChua} lớp chưa có điểm.</b>}</p>
          {tt.duocChot && (
            <FormHanhDong action={hdChotTuan} xacNhan={`Chốt kết quả ${tenTuan}?`}>
              <input type="hidden" name="tuanId" value={tuanId} />
              <NutGui className="nut-chinh"><Icon ten="khoa" /> Chốt tuần</NutGui>
            </FormHanhDong>
          )}
        </>
      ) : (
        <>
          <div className="font-semibold"><Icon ten="khoa" /> {tenTuan} đã chốt{tt.phienBan && <span className="font-normal text-slate-600"> · {tt.phienBan.nguoiChot}, {gioVN(tt.phienBan.chotLuc)}{tt.phienBan.so > 1 ? ` (lần ${tt.phienBan.so})` : ""}</span>}</div>
          {tt.duocChot && (
            <details>
              <summary className="cursor-pointer text-doan"><Icon ten="mo-khoa" /> Mở chốt để sửa điểm</summary>
              <FormHanhDong action={hdMoChot} className="mt-2 space-y-2" xacNhan={`Mở chốt ${tenTuan}?`}>
                <input type="hidden" name="tuanId" value={tuanId} />
                <textarea name="lyDo" required minLength={5} maxLength={500} rows={2} className="o-nhap w-full" placeholder="Lý do mở chốt (ít nhất 5 ký tự, ghi vào nhật ký)" />
                <NutGui className="nut-phu nut-nho">Mở chốt</NutGui>
              </FormHanhDong>
            </details>
          )}
        </>
      )}
    </div>
  );
}
