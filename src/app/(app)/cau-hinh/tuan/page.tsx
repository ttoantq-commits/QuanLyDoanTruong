import type { Metadata } from "next";
import { ONgay } from "@/components/o-ngay";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachDot, danhSachTuan } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdHuyDot, hdHuyTuan, hdLuuDot, hdSinhTuan, hdSuaTuan, hdThemTuan } from "@/app/actions/cau-hinh";
import { ngayThuVN, ngayVN } from "@/lib/dinh-dang";
import type { Tuan } from "@/lib/services/nam-hoc";

export const metadata: Metadata = { title: "Tuần và đợt" };

function ChonTuan({ tuan, chon }: { tuan: Tuan[]; chon: string[] }) {
  const so = tuan.filter((t) => chon.includes(t.id)).map((t) => t.soTuan);
  const tu = so.length ? Math.min(...so) : tuan[0]?.soTuan;
  const den = so.length ? Math.max(...so) : tuan[tuan.length - 1]?.soTuan;
  const chon1 = (name: string, macDinh?: number) => (
    <select name={name} className="o-nhap" defaultValue={macDinh} required>
      {tuan.map((t) => <option key={t.id} value={t.soTuan}>{t.ten} · {ngayVN(t.tuNgay).slice(0, 5)}</option>)}
    </select>
  );
  return (
    <div className="grid grid-cols-2 gap-3">
      <div><label className="nhan">Từ tuần</label>{chon1("tuTuan", tu)}</div>
      <div><label className="nhan">Đến tuần</label>{chon1("denTuan", den)}</div>
      <p className="col-span-2 text-xs text-slate-500">Các đợt được dùng chung tuần, ví dụ Đợt 1 tuần 1–10, Đợt 2 tuần 1–20.</p>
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold">Đợt thi đua ({dot.length})</h2>
        </div>
        {dot.map((d) => (
          <div key={d.id} className="rounded-lg border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold">{d.ten}</span>
              <span className="text-sm text-slate-500">{(() => { const so = tuan.filter((t) => d.tuanIds.includes(t.id)).map((t) => t.soTuan); return so.length ? `Tuần ${Math.min(...so)} – ${Math.max(...so)} (${so.length} tuần)` : "Chưa có tuần"; })()}</span>
              {d.trangThai === "DA_CHOT" && <span className="huy-hieu bg-slate-200">Đã chốt</span>}
            </div>
            {sua && d.trangThai === "MO" && (
              <details name="sua" className="mt-2">
                <summary className="sua cursor-pointer text-sm text-doan">Sửa đợt</summary>
                <FormHanhDong action={hdLuuDot} className="mt-2 space-y-3">
                  <input type="hidden" name="id" value={d.id} />
                  <input name="ten" defaultValue={d.ten} className="o-nhap" required maxLength={100} />
                  <ChonTuan tuan={tuan} chon={d.tuanIds} />
                  <NutGui className="nut-phu nut-nho">Lưu đợt</NutGui>
                </FormHanhDong>
                <FormHanhDong action={hdHuyDot} className="mt-2" xacNhan={`Hủy ${d.ten}?`}>
                  <input type="hidden" name="id" value={d.id} />
                  <NutGui className="nut-nguy nut-nho">Hủy đợt</NutGui>
                </FormHanhDong>
              </details>
            )}
          </div>
        ))}
        {sua && tuan.length > 0 && (
          <details className="khoi-tao rounded-lg bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm font-medium text-doan">+ Tạo đợt mới</summary>
            <FormHanhDong action={hdLuuDot} xoaSauKhiXong className="mt-2 space-y-3">
              <input name="ten" className="o-nhap" placeholder={`Đợt ${dot.length + 1}`} required maxLength={100} />
              <ChonTuan tuan={tuan} chon={[]} />
              <NutGui className="nut-phu nut-nho">Tạo đợt</NutGui>
            </FormHanhDong>
          </details>
        )}
      </section>

      <section className="the space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
                  <td className="whitespace-nowrap text-sm">{ngayThuVN(t.tuNgay)}<br />{ngayThuVN(t.denNgay)}</td>
                  <td>{t.tenDot ?? <span className="text-slate-400">—</span>}</td>
                  <td>{t.trangThai === "DA_CHOT" ? "Đã chốt" : "Mở"}</td>
                  {sua && (
                    <td>
                      {t.trangThai === "MO" && (
                        <details name="sua">
                          <summary className="sua cursor-pointer text-xs text-doan">Sửa</summary>
                          <FormHanhDong action={hdSuaTuan} className="mt-1 flex flex-wrap gap-1">
                            <input type="hidden" name="id" value={t.id} />
                            <ONgay name="tuNgay" defaultValue={t.tuNgay} className="o-nhap w-36 py-1" required />
                            <ONgay name="denNgay" defaultValue={t.denNgay} className="o-nhap w-36 py-1" required />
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
          <details className="khoi-tao rounded-lg bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm text-doan">+ Thêm tuần thủ công</summary>
            <FormHanhDong action={hdThemTuan} className="mt-2 flex flex-wrap items-end gap-3">
              <div><label className="nhan">Số tuần</label><input name="soTuan" className="o-nhap w-24" inputMode="numeric" required /></div>
              <div><label className="nhan">Từ ngày</label><ONgay name="tuNgay" required /></div>
              <div><label className="nhan">Đến ngày</label><ONgay name="denNgay" required /></div>
              <NutGui className="nut-phu">Thêm</NutGui>
            </FormHanhDong>
          </details>
        )}
      </section>
    </div>
  );
}
