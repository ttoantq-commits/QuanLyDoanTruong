import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachDot, danhSachTuan } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdHuyDot, hdHuyTuan, hdLuuDot, hdSinhTuan, hdSuaTuan, hdThemTuan } from "@/app/actions/cau-hinh";
import { ngayVN } from "@/lib/dinh-dang";
import type { Tuan } from "@/lib/services/nam-hoc";

export const metadata: Metadata = { title: "Tuần và đợt" };

function ChonTuan({ tuan, chon, dotHienTai }: { tuan: Tuan[]; chon: string[]; dotHienTai?: string }) {
  return (
    <div className="grid max-h-64 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-4">
      {tuan.map((t) => {
        const khac = t.tenDot && t.tenDot !== dotHienTai;
        return (
          <label key={t.id} className={`flex items-center gap-1.5 rounded border px-2 py-1 text-xs ${khac ? "border-slate-100 text-slate-400" : "border-slate-200"}`}>
            <input type="checkbox" name="tuanId" value={t.id} defaultChecked={chon.includes(t.id)} disabled={!!khac} />
            {t.ten} <span className="text-slate-400">{ngayVN(t.tuNgay).slice(0, 5)}</span>{khac && <span>({t.tenDot})</span>}
          </label>
        );
      })}
    </div>
  );
}

export default async function TrangTuan() {
  const p = await batBuocDangNhap();
  if (!p.namHoc) return null;
  const sua = coVaiTro(p, "PHU_TRACH");
  const [tuan, dot] = await Promise.all([danhSachTuan(p), danhSachDot(p)]);
  return (
    <div className="space-y-4">
      <section className="the space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Đợt thi đua ({dot.length})</h2>
        </div>
        {dot.map((d) => (
          <div key={d.id} className="rounded-lg border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{d.ten}</span>
              <span className="text-sm text-slate-500">{d.tuanIds.length} tuần: {tuan.filter((t) => d.tuanIds.includes(t.id)).map((t) => t.soTuan).join(", ")}</span>
              {d.trangThai === "DA_CHOT" && <span className="huy-hieu bg-slate-200">Đã chốt</span>}
            </div>
            {sua && d.trangThai === "MO" && (
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-doan">Sửa đợt</summary>
                <FormHanhDong action={hdLuuDot} className="mt-2 space-y-2">
                  <input type="hidden" name="id" value={d.id} />
                  <input name="ten" defaultValue={d.ten} className="o-nhap" required maxLength={100} />
                  <ChonTuan tuan={tuan} chon={d.tuanIds} dotHienTai={d.ten} />
                  <NutGui className="nut-phu nut-nho">Lưu đợt</NutGui>
                </FormHanhDong>
                <FormHanhDong action={hdHuyDot} className="mt-2" xacNhan={`Hủy ${d.ten}? Các tuần sẽ được bỏ khỏi đợt.`}>
                  <input type="hidden" name="id" value={d.id} />
                  <NutGui className="nut-nguy nut-nho">Hủy đợt</NutGui>
                </FormHanhDong>
              </details>
            )}
          </div>
        ))}
        {sua && tuan.length > 0 && (
          <details className="rounded-lg bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm font-medium text-doan">+ Tạo đợt mới</summary>
            <FormHanhDong action={hdLuuDot} xoaSauKhiXong className="mt-2 space-y-2">
              <input name="ten" className="o-nhap" placeholder={`Đợt ${dot.length + 1}`} required maxLength={100} />
              <ChonTuan tuan={tuan} chon={[]} />
              <NutGui className="nut-phu nut-nho">Tạo đợt</NutGui>
            </FormHanhDong>
          </details>
        )}
      </section>

      <section className="the space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Tuần ({tuan.length})</h2>
          {sua && (
            <FormHanhDong action={hdSinhTuan}><NutGui className="nut-phu nut-nho">Sinh tiếp tuần còn thiếu</NutGui></FormHanhDong>
          )}
        </div>
        <p className="text-xs text-slate-500">Tuần được tự sinh khi tạo năm học: mỗi tuần từ Thứ Hai đến Chủ nhật, tuần 1 bắt đầu từ Thứ Hai đầu tiên kể từ ngày bắt đầu năm học. Tuần nghỉ (Tết, thi) có thể hủy.</p>
        <div className="overflow-x-auto">
          <table className="bang">
            <thead><tr><th>Tuần</th><th>Từ – đến</th><th>Đợt</th><th>Trạng thái</th>{sua && <th></th>}</tr></thead>
            <tbody>
              {tuan.map((t) => (
                <tr key={t.id}>
                  <td className="whitespace-nowrap font-medium">{t.ten}</td>
                  <td className="whitespace-nowrap">{ngayVN(t.tuNgay)} – {ngayVN(t.denNgay)}</td>
                  <td>{t.tenDot ?? <span className="text-slate-400">—</span>}</td>
                  <td>{t.trangThai === "DA_CHOT" ? "Đã chốt" : "Mở"}</td>
                  {sua && (
                    <td>
                      {t.trangThai === "MO" && (
                        <details>
                          <summary className="cursor-pointer text-xs text-doan">Sửa</summary>
                          <FormHanhDong action={hdSuaTuan} className="mt-1 flex flex-wrap gap-1">
                            <input type="hidden" name="id" value={t.id} />
                            <input type="date" name="tuNgay" defaultValue={t.tuNgay} className="o-nhap w-40 py-1" required />
                            <input type="date" name="denNgay" defaultValue={t.denNgay} className="o-nhap w-40 py-1" required />
                            <NutGui className="nut-phu nut-nho">Lưu</NutGui>
                          </FormHanhDong>
                          <FormHanhDong action={hdHuyTuan} className="mt-1" xacNhan={`Hủy ${t.ten}?`}>
                            <input type="hidden" name="id" value={t.id} />
                            <NutGui className="nut-nguy nut-nho">Hủy tuần</NutGui>
                          </FormHanhDong>
                        </details>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {tuan.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-slate-400">Chưa có tuần. Bấm “Tự sinh tuần”.</td></tr>}
            </tbody>
          </table>
        </div>
        {sua && (
          <details className="rounded-lg bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm text-doan">+ Thêm tuần thủ công</summary>
            <FormHanhDong action={hdThemTuan} className="mt-2 flex flex-wrap items-end gap-2">
              <div><label className="nhan">Số tuần</label><input name="soTuan" className="o-nhap w-24" inputMode="numeric" required /></div>
              <div><label className="nhan">Từ ngày</label><input type="date" name="tuNgay" className="o-nhap" required /></div>
              <div><label className="nhan">Đến ngày</label><input type="date" name="denNgay" className="o-nhap" required /></div>
              <NutGui className="nut-phu">Thêm</NutGui>
            </FormHanhDong>
          </details>
        )}
      </section>
    </div>
  );
}
