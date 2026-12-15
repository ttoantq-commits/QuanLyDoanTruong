import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachTieuChi, TEN_PHAN } from "@/lib/services/nam-hoc";
import { layCoDoGapDoi, layDiemGoc } from "@/lib/services/cham-diem";
import { KhungGapDoi } from "@/components/khung-gap-doi";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdGopYBarem } from "@/app/actions/bao-cao";
import { diemVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Barem chấm" };

// Barem chấm chỉ đọc cho cờ đỏ và GVCN: căn cứ thực hiện; cờ đỏ góp ý qua tin nhắn riêng với Đoàn trường.
export default async function TrangBarem() {
  const p = await batBuocDangNhap();
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  if (!coVaiTro(p, "CO_DO", "GVCN", "CAN_BO_LOP", "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH")) return <p className="the text-sm">Bạn không có quyền xem barem.</p>;
  const [ds, diemGoc, gapDoi] = await Promise.all([danhSachTieuChi(p, true), layDiemGoc(p).catch(() => null), layCoDoGapDoi(p)]);
  const laCoDo = coVaiTro(p, "CO_DO");
  return (
    <div className="space-y-4">
      <section className="the">
        <h1 className="text-lg font-bold">Barem chấm năm học {p.namHoc.ten}</h1>
        <p className="text-sm text-slate-600">
          Căn cứ để cờ đỏ ghi nhận nền nếp, học tập. Điểm âm là trừ, điểm dương là cộng.
          {diemGoc !== null && <> Điểm tuần của lớp = điểm gốc <b>{diemVN(diemGoc)}</b> + tổng điểm các ghi nhận.</>}
        </p>
      </section>
      {coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH") && <KhungGapDoi bat={gapDoi} />}
      {(["NEN_NEP", "HOC_TAP"] as const).map((ph) => {
        const dong = ds.filter((t) => t.phan === ph);
        return (
          <section key={ph} className="the">
            <h2 className="mb-2 font-bold text-doan">{ph === "NEN_NEP" ? "I" : "II"}. {TEN_PHAN[ph]}</h2>
            <div className="overflow-x-auto">
              <table className="bang">
                <thead><tr><th>STT</th><th>Tên tiêu chí</th><th>Nội dung</th><th className="text-right">Điểm</th><th>Ghi chú</th></tr></thead>
                <tbody>
                  {dong.map((t) => (
                    <tr key={t.id}>
                      <td>{t.stt}</td>
                      <td className="font-medium">{t.ten}</td>
                      <td className="max-w-xs whitespace-pre-line text-xs">{t.noiDung}</td>
                      <td className={`whitespace-nowrap text-right font-semibold ${Number(t.diem) < 0 ? "text-red-700" : "text-green-700"}`}>
                        {Number(t.diem) > 0 ? "+" : ""}{diemVN(t.diem)}
                        {gapDoi && Number(t.diem) < 0 && <span className="block text-xs font-normal text-red-600">cờ đỏ: {diemVN(String(Number(t.diem) * 2))}</span>}
                      </td>
                      <td className="text-xs">{t.ghiChu}</td>
                    </tr>
                  ))}
                  {dong.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-slate-400">Chưa có tiêu chí.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      {laCoDo && (
        <section className="the">
          <h2 className="font-bold">Góp ý barem</h2>
          <p className="mb-2 text-xs text-slate-500">Góp ý được gửi tới Đoàn trường qua tin nhắn riêng. Xem câu trả lời ở <Link className="text-doan" href={`/tin-nhan?kenh=rieng&cd=${p.nguoiDung.id}`}>Tin nhắn</Link>.</p>
          <FormHanhDong action={hdGopYBarem} xoaSauKhiXong className="space-y-3">
            <div>
              <label className="nhan">Về tiêu chí (không bắt buộc)</label>
              <select name="tieuChi" className="o-nhap">
                <option value="">— Góp ý chung —</option>
                {(["NEN_NEP", "HOC_TAP"] as const).map((ph) => (
                  <optgroup key={ph} label={TEN_PHAN[ph]}>
                    {ds.filter((t) => t.phan === ph).map((t) => <option key={t.id} value={`${t.stt}. ${t.ten}`}>{t.stt}. {t.ten} ({diemVN(t.diem)})</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <div><label className="nhan">Nội dung góp ý</label><textarea name="noiDung" rows={3} className="o-nhap" required maxLength={2000} /></div>
            <NutGui>Gửi góp ý</NutGui>
          </FormHanhDong>
        </section>
      )}
    </div>
  );
}
