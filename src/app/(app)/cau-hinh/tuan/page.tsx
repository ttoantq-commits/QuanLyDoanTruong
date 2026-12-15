import type { Metadata } from "next";
import { ONgay } from "@/components/o-ngay";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachDot, danhSachTuan } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdHuyDot, hdHuyTuan, hdLuuDot, hdSinhTuan, hdSuaTuan, hdThemTuan } from "@/app/actions/cau-hinh";
import { ngayVN } from "@/lib/dinh-dang";
import type { Tuan } from "@/lib/services/nam-hoc";
import { NutXoa } from "@/components/nut-xoa";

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
    <div className="grid grid-cols-2 gap-3 lg:contents">
      <div><label className="nhan">Từ tuần</label>{chon1("tuTuan", tu)}</div>
      <div><label className="nhan">Đến tuần</label>{chon1("denTuan", den)}</div>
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
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {dot.map((d) => {
            const so = tuan.filter((t) => d.tuanIds.includes(t.id)).map((t) => t.soTuan);
            return (
              <li key={d.id} className="relative px-3 py-2 text-sm">
                <div className="pr-12">
                  <b className="font-semibold">{d.ten}</b>
                  <span className="text-slate-500"> · {so.length ? `Tuần ${Math.min(...so)}–${Math.max(...so)} (${so.length} tuần)` : "Chưa có tuần"}</span>
                  {d.trangThai === "DA_CHOT" && <span className="huy-hieu ml-2 bg-slate-200">Đã chốt</span>}
                </div>
                {sua && d.trangThai === "MO" && (
                  <details name="sua">
                    <summary className="sua absolute right-3 top-2 cursor-pointer list-none text-sm text-doan [&::-webkit-details-marker]:hidden">Sửa</summary>
                    <FormHanhDong tuLuu action={hdLuuDot} className="mt-2 grid gap-3 lg:grid-cols-3 lg:items-end">
                      <input type="hidden" name="id" value={d.id} />
                      <div><label className="nhan">Tên đợt</label><input name="ten" defaultValue={d.ten} className="o-nhap" required maxLength={100} /></div>
                      <ChonTuan tuan={tuan} chon={d.tuanIds} />
                    </FormHanhDong>
                    <NutXoa action={hdHuyDot} id={d.id} hoi={`Xóa ${d.ten}?`} className="mt-2 block" />
                  </details>
                )}
              </li>
            );
          })}
          {dot.length === 0 && <li className="px-3 py-3 text-sm text-slate-400">Chưa có đợt.</li>}
        </ul>
        {sua && tuan.length > 0 && (
          <details className="khoi-tao rounded-lg bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm font-medium text-doan">+ Tạo đợt mới</summary>
            <FormHanhDong action={hdLuuDot} xoaSauKhiXong className="mt-2 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
              <div><label className="nhan">Tên đợt</label><input name="ten" className="o-nhap" placeholder={`Đợt ${dot.length + 1}`} required maxLength={100} /></div>
              <ChonTuan tuan={tuan} chon={[]} />
              <NutGui className="nut-chinh lg:py-3">Tạo đợt</NutGui>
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
        <p className="text-xs text-slate-500">Tuần tự sinh, Thứ Hai đến Chủ nhật. Tuần nghỉ (Tết, thi) có thể xóa.</p>
        <div className="rounded-lg border border-slate-200">
          <div className="hidden grid-cols-[5rem_1fr_6rem] gap-3 border-b border-slate-100 py-2 pl-3 pr-14 text-xs font-semibold text-slate-500 sm:grid xl:grid-cols-[5rem_13rem_1fr_6rem]">
            <span>Tuần</span><span className="hidden xl:block">Từ – đến</span><span className="text-center">Đợt</span><span className="text-center">Trạng thái</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {tuan.map((t) => (
              <li key={t.id} className="relative px-3 py-2 text-sm">
                <div className="pr-12 sm:hidden">
                  <b className="font-medium">{t.ten}</b>
                  {t.tenDot && <span className="text-slate-500"> · {t.tenDot}</span>}
                  {t.trangThai === "DA_CHOT" && <span className="huy-hieu ml-2 bg-slate-200">Đã chốt</span>}
                </div>
                <div className="hidden grid-cols-[5rem_1fr_6rem] items-center gap-3 pr-12 sm:grid xl:grid-cols-[5rem_13rem_1fr_6rem]">
                  <b className="font-medium">{t.ten}</b>
                  <span className="hidden whitespace-nowrap xl:block">{ngayVN(t.tuNgay)} – {ngayVN(t.denNgay)}</span>
                  <span className="text-center">{t.tenDot ?? <span className="text-slate-400">—</span>}</span>
                  <span className="text-center">{t.trangThai === "DA_CHOT" ? "Đã chốt" : "Mở"}</span>
                </div>
                {sua && t.trangThai === "MO" && (
                  <details name="sua">
                    <summary className="sua absolute right-3 top-2 cursor-pointer list-none text-sm text-doan [&::-webkit-details-marker]:hidden">Sửa</summary>
                    <FormHanhDong tuLuu action={hdSuaTuan} className="mt-2 grid gap-3 sm:flex sm:flex-wrap">
                      <input type="hidden" name="id" value={t.id} />
                      <div className="sm:w-40"><label className="nhan">Từ ngày</label><ONgay name="tuNgay" defaultValue={t.tuNgay} required /></div>
                      <div className="sm:w-40"><label className="nhan">Đến ngày</label><ONgay name="denNgay" defaultValue={t.denNgay} required /></div>
                    </FormHanhDong>
                    <NutXoa action={hdHuyTuan} id={t.id} hoi={`Xóa ${t.ten}?`} className="mt-2 block" />
                  </details>
                )}
              </li>
            ))}
            {tuan.length === 0 && <li className="px-3 py-3 text-sm text-slate-400">Chưa có tuần. Bấm “Sinh tiếp tuần còn thiếu”.</li>}
          </ul>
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
