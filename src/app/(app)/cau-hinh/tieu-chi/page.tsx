import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachTieuChi, layNguong } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdDungTieuChi, hdLuuNguong, hdLuuTieuChi, hdNhapNhieuTieuChi } from "@/app/actions/cau-hinh";
import { diemVN } from "@/lib/dinh-dang";
import { layDiemGoc } from "@/lib/services/cham-diem";
import { hdLuuDiemGoc } from "@/app/actions/cham-diem";
import { TEN_PHAN, type TieuChi } from "@/lib/services/nam-hoc";

export const metadata: Metadata = { title: "Barem chấm" };

function ChonPhan({ macDinh }: { macDinh?: string }) {
  return (
    <div><label className="nhan">Phần</label>
      <select name="phan" className="o-nhap" defaultValue={macDinh ?? "NEN_NEP"}>
        <option value="NEN_NEP">Nền nếp (lỗi vi phạm, việc tốt)</option>
        <option value="HOC_TAP">Học tập (điểm cao, điểm kém, …)</option>
      </select>
    </div>
  );
}

function OTieuChi({ t, sttGoiY }: { t?: TieuChi; sttGoiY?: number }) {
  return (
    <>
      {t && <input type="hidden" name="id" value={t.id} />}
      <ChonPhan macDinh={t?.phan} />
      <div className="grid gap-3 sm:grid-cols-[5rem_1fr_7rem]">
        <div><label className="nhan">STT</label><input name="stt" className="o-nhap" inputMode="numeric" required defaultValue={t?.stt ?? sttGoiY} /></div>
        <div><label className="nhan">Tên tiêu chí</label><input name="ten" className="o-nhap" required maxLength={300} defaultValue={t?.ten} /></div>
        <div><label className="nhan">Điểm (±)</label><input name="diem" className="o-nhap" inputMode="decimal" required placeholder="-2 hoặc 5" defaultValue={t ? diemVN(t.diem) : ""} /></div>
      </div>
      <div><label className="nhan">Nội dung tiêu chí</label><textarea name="noiDung" rows={2} className="o-nhap" maxLength={3000} defaultValue={t?.noiDung ?? ""} /></div>
      <div><label className="nhan">Ghi chú</label><input name="ghiChu" className="o-nhap" maxLength={1000} defaultValue={t?.ghiChu ?? ""} /></div>
    </>
  );
}

export default async function TrangTieuChi() {
  const p = await batBuocDangNhap();
  if (!p.namHoc) return null;
  const suaTc = coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG");
  const suaNguong = coVaiTro(p, "PHU_TRACH");
  const [ds, nguong, diemGoc] = await Promise.all([danhSachTieuChi(p), layNguong(p), layDiemGoc(p)]);
  const sttMoi = Math.max(0, ...ds.filter((x) => x.dangDung && x.phan === "NEN_NEP").map((x) => x.stt)) + 1;
  return (
    <div className="space-y-4">
      <section className="the">
        <h2 className="font-bold">Điểm gốc mỗi tuần</h2>
        <p className="mb-2 text-xs text-slate-500">Điểm tuần của lớp = điểm gốc + tổng điểm các lỗi (trừ) và việc tốt (cộng) cờ đỏ ghi nhận trong tuần. Ví dụ điểm gốc 100. Đổi điểm gốc không làm thay đổi điểm đã lưu.</p>
        {suaTc ? (
          <FormHanhDong action={hdLuuDiemGoc} className="flex items-end gap-3">
            <div className="w-32"><label className="nhan">Điểm gốc</label><input name="diemGoc" className="o-nhap" inputMode="decimal" required defaultValue={diemVN(diemGoc)} /></div>
            <NutGui className="nut-phu">Lưu</NutGui>
          </FormHanhDong>
        ) : <p className="text-lg font-semibold">{diemVN(diemGoc)}</p>}
      </section>
      <section className="the">
        <h2 className="font-bold">Barem chấm năm học {p.namHoc.ten}</h2>
        <p className="mb-2 text-xs text-slate-500">
          Điểm âm là trừ, điểm dương là cộng. Năm học này {p.namHoc.cheDoCham === "THEO_TIEU_CHI" ? "chấm theo tiêu chí" : "đang nhập tổng điểm (tiêu chí chỉ để tham khảo)"}.
        </p>
        {(["NEN_NEP", "HOC_TAP"] as const).map((ph) => (
          <div key={ph} className="mt-3">
            <h3 className="mb-1 text-sm font-bold text-doan">{TEN_PHAN[ph]}</h3>
        <div className="overflow-x-auto">
          <table className="bang">
            <thead><tr><th>STT</th><th>Tên tiêu chí</th><th>Nội dung</th><th className="text-right">Điểm</th><th>Ghi chú</th>{suaTc && <th></th>}</tr></thead>
            <tbody>
              {ds.filter((t) => t.phan === ph).map((t) => (
                <tr key={t.id} className={t.dangDung ? "" : "text-slate-400"}>
                  <td>{t.stt}</td>
                  <td className="font-medium">{t.ten}{!t.dangDung && <span className="huy-hieu ml-1 bg-slate-200">Ngừng</span>}</td>
                  <td className="max-w-xs whitespace-pre-line text-xs">{t.noiDung}</td>
                  <td className={`text-right font-semibold ${Number(t.diem) < 0 ? "text-red-700" : "text-green-700"}`}>{Number(t.diem) > 0 ? "+" : ""}{diemVN(t.diem)}</td>
                  <td className="text-xs">{t.ghiChu}</td>
                  {suaTc && (
                    <td>
                      <details name="sua">
                        <summary className="sua cursor-pointer text-xs text-doan">Sửa</summary>
                        <div className="mt-2 w-[min(80vw,32rem)] space-y-3 rounded-lg bg-slate-50 p-3">
                          <FormHanhDong action={hdLuuTieuChi} className="space-y-3"><OTieuChi t={t} /><NutGui className="nut-phu nut-nho">Lưu</NutGui></FormHanhDong>
                          <FormHanhDong action={hdDungTieuChi}>
                            <input type="hidden" name="id" value={t.id} /><input type="hidden" name="dangDung" value={t.dangDung ? "0" : "1"} />
                            <NutGui className="nut-phu nut-nho">{t.dangDung ? "Ngừng dùng" : "Dùng lại"}</NutGui>
                          </FormHanhDong>
                        </div>
                      </details>
                    </td>
                  )}
                </tr>
              ))}
              {ds.filter((t) => t.phan === ph).length === 0 && <tr><td colSpan={6} className="py-4 text-center text-slate-400">Chưa có tiêu chí.</td></tr>}
            </tbody>
          </table>
        </div>
          </div>
        ))}
        {suaTc && (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <details className="khoi-tao rounded-lg bg-slate-50 p-3" open={ds.length === 0}>
              <summary className="cursor-pointer text-sm font-medium text-doan">+ Thêm một tiêu chí</summary>
              <FormHanhDong action={hdLuuTieuChi} xoaSauKhiXong className="mt-2 space-y-3"><OTieuChi sttGoiY={sttMoi} /><NutGui>Thêm tiêu chí</NutGui></FormHanhDong>
            </details>
            <details className="khoi-tao rounded-lg bg-slate-50 p-3">
              <summary className="cursor-pointer text-sm font-medium text-doan">+ Dán nhiều tiêu chí từ Excel</summary>
              <FormHanhDong action={hdNhapNhieuTieuChi} xoaSauKhiXong className="mt-2 space-y-3">
                <p className="text-xs text-slate-600">Trong Excel, chọn 5 cột theo thứ tự <b>STT | Tên tiêu chí | Nội dung | Điểm | Ghi chú</b> (không lấy dòng tiêu đề), sao chép rồi dán vào ô dưới. Có lỗi ở bất kỳ dòng nào thì không dòng nào được ghi.</p>
                <ChonPhan />
                <textarea name="vanBan" rows={6} className="o-nhap font-mono text-xs" required />
                <NutGui>Nhập</NutGui>
              </FormHanhDong>
            </details>
          </div>
        )}
      </section>

      <section className="the">
        <h2 className="font-bold">Ngưỡng cảnh báo điểm tuần</h2>
        <p className="mb-2 text-xs text-slate-500">Khi nhập điểm ngoài khoảng này, hệ thống hỏi xác nhận lần hai (không chặn). Để trống là không cảnh báo.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["NHAP_TONG", "THEO_TIEU_CHI"] as const).map((cd) => (
            <FormHanhDong key={cd} action={hdLuuNguong} className="space-y-3 rounded-lg border border-slate-200 p-3">
              <input type="hidden" name="cheDoCham" value={cd} />
              <div className="text-sm font-medium">{cd === "NHAP_TONG" ? "Nhập tổng điểm" : "Chấm theo tiêu chí"}</div>
              <div className="flex gap-3">
                <div className="flex-1"><label className="nhan">Tối thiểu</label><input name="toiThieu" className="o-nhap" inputMode="decimal" defaultValue={diemVN(nguong[cd].toiThieu)} disabled={!suaNguong} /></div>
                <div className="flex-1"><label className="nhan">Tối đa</label><input name="toiDa" className="o-nhap" inputMode="decimal" defaultValue={diemVN(nguong[cd].toiDa)} disabled={!suaNguong} /></div>
              </div>
              {suaNguong && <NutGui className="nut-phu nut-nho">Lưu ngưỡng</NutGui>}
            </FormHanhDong>
          ))}
        </div>
      </section>
    </div>
  );
}
