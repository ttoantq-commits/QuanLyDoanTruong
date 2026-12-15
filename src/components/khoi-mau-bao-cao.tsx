// Mẫu báo cáo tuần của trường: nhập báo cáo cũ (Word) để Tự điền viết theo câu chữ quen dùng; sửa từng dòng mẫu.
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdBoMau, hdLuuMau, hdNhapMauWord } from "@/app/actions/bao-cao";
import { NHAN_TRUONG_MAU, type MauBaoCao, type MauDaLuu } from "@/lib/services/mau-bao-cao";
import { gioVN } from "@/lib/dinh-dang";
import { Icon } from "@/components/bieu-tuong";

export function KhoiMauBaoCao({ m }: { m: MauDaLuu }) {
  const truong = Object.keys(NHAN_TRUONG_MAU) as (keyof MauBaoCao)[];
  return (
    <details className="rounded-lg border border-slate-200 p-3 print:hidden">
      <summary className="cursor-pointer text-sm font-semibold text-doan">
        <Icon ten="tep" /> Mẫu báo cáo của trường {m.daCo ? `(đang dùng${m.tenTep ? `: ${m.tenTep}` : ""})` : "(chưa có, đang viết theo mặc định)"}
      </summary>
      <div className="mt-3 space-y-4">
        <FormHanhDong action={hdNhapMauWord} className="space-y-2">
          <label className="nhan">Nhập báo cáo tuần cũ làm mẫu (file Word .docx, tối đa 5 file)</label>
          <input type="file" name="tep" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple required className="block w-full text-sm" />
          <NutGui className="nut-phu">Đọc file và tạo mẫu</NutGui>
          <p className="text-xs text-slate-500">Hệ thống đọc câu mở đầu, cách ghi từng lớp, nhãn Nền nếp / Học tập, dòng ba tập thể dẫn đầu / xếp cuối trong file. Điểm và dữ liệu đã có không bị thay đổi.</p>
        </FormHanhDong>

        <FormHanhDong key={m.suaLuc ?? "mac-dinh"} action={hdLuuMau} className="space-y-3">
          <p className="text-xs text-slate-500">Các ô trong ngoặc nhọn được thay bằng số liệu khi Tự điền, ví dụ {"{tuan}"} → tuần 12, {"{lop}"} → 10A2.</p>
          {truong.map((k) => (
            <div key={k}>
              <label className="nhan">{NHAN_TRUONG_MAU[k].nhan}</label>
              {k === "moDau" || k === "ketLuan"
                ? <textarea name={k} rows={2} className="o-nhap text-sm" maxLength={500} defaultValue={m.mau[k]} />
                : <input name={k} className="o-nhap text-sm" maxLength={500} defaultValue={m.mau[k]} />}
              {NHAN_TRUONG_MAU[k].goiY && <p className="mt-0.5 text-xs text-slate-400">Dùng được: {NHAN_TRUONG_MAU[k].goiY}</p>}
            </div>
          ))}
          <NutGui className="nut-chinh">Lưu mẫu</NutGui>
          {m.suaLuc && <p className="text-xs text-slate-500">Sửa lần cuối {gioVN(m.suaLuc)}.</p>}
        </FormHanhDong>

        {m.nguon && (
          <details>
            <summary className="cursor-pointer text-xs text-slate-500">Xem chữ đọc được từ file</summary>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-2 text-xs">{m.nguon}</pre>
          </details>
        )}
        {m.daCo && (
          <FormHanhDong action={hdBoMau} xacNhan="Bỏ mẫu của trường và quay về cách viết mặc định?">
            <NutGui className="text-xs text-red-700 underline">Bỏ mẫu, dùng cách viết mặc định</NutGui>
          </FormHanhDong>
        )}
      </div>
    </details>
  );
}
