import type { Metadata } from "next";
import { NutXoa } from "@/components/nut-xoa";
import { hdXoaHocSinh } from "@/app/actions/hoc-sinh";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { danhSachLop } from "@/lib/services/nam-hoc";
import { coTheSuaHocSinh, danhSachHocSinh } from "@/lib/services/hoc-sinh";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonLop } from "@/components/chon-lop";
import { hdNhapExcelHocSinh, hdSuaHocSinh, hdThemHocSinh } from "@/app/actions/hoc-sinh";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { ngayVN } from "@/lib/dinh-dang";
import { lopCuaToi } from "@/lib/services/to-chuc-doan";
import { OHocSinh } from "./o-hoc-sinh";
import { Icon } from "@/components/bieu-tuong";

export const metadata: Metadata = { title: "Học sinh" };

export default async function TrangHocSinh({ searchParams }: { searchParams: Promise<{ lop?: string }> }) {
  const p = await batBuocDangNhap();
  if (!p.namHoc) return null;
  const pham = await lopCuaToi(p);
  const lop = (await danhSachLop(p, true)).filter((l) => !pham || pham.has(l.id));
  if (lop.length === 0) return <p className="the text-sm">Chưa có lớp. Hãy khai báo lớp trước.</p>;
  const { lop: lopId } = await searchParams;
  const chon = lop.find((l) => l.id === lopId) ?? lop[0];
  const ds = await danhSachHocSinh(p, chon.id);
  const sua = coTheSuaHocSinh(p, chon.id);
  const lopSua = lop.filter((l) => coTheSuaHocSinh(p, l.id)).map((l) => ({ id: l.id, ten: l.ten }));
  const quanLy = coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG");
  return (
    <div className="space-y-4">
      {quanLy && (
        <details className="khoi-tao the">
          <summary className="cursor-pointer font-bold text-doan">＋ Nhập học sinh cả trường từ file Excel</summary>
          <div className="mt-3 space-y-2">
          <p className="mb-2 text-xs text-slate-500">
            Cột: <b>STT, Họ và tên, Lớp, Ngày sinh, Giới tính, CCCD, Địa chỉ, Đoàn viên, Chỗ ở, Ghi chú</b>. CCCD bắt buộc. Ngày sinh dd/mm/yyyy.
            Trùng CCCD thì cập nhật, chưa có thì thêm. Có lỗi thì không ghi dòng nào.
          </p>
          <a href="/api/mau-hoc-sinh" className="nut-phu nut-nho mb-2"><Icon ten="tai-xuong" /> Tải file mẫu</a>
          <FormHanhDong action={hdNhapExcelHocSinh} xoaSauKhiXong className="space-y-3">
            <input type="file" name="file" required accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-doan" />
            <NutGui>Tải lên và nhập</NutGui>
          </FormHanhDong>
          </div>
        </details>
      )}
      {lopSua.length > 0 && (
        <details className="khoi-tao the">
          <summary className="cursor-pointer font-bold text-doan">＋ Thêm học sinh</summary>
          <div className="mt-3 space-y-2">
          <FormHanhDong action={hdThemHocSinh} xoaSauKhiXong className="space-y-3">
            <OHocSinh lop={{ ds: lopSua, chon: lopSua.some((l) => l.id === chon.id) ? chon.id : lopSua[0].id }} />
            <NutGui>Thêm</NutGui>
          </FormHanhDong>
          </div>
        </details>
      )}
      <section className="the p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3">
          <label className="text-sm font-semibold">Lớp</label>
          <ChonLop ds={lop.map((l) => ({ id: l.id, ten: l.ten }))} chon={chon.id} className="o-nhap w-32" />
          <span className="text-sm text-slate-500">{ds.filter((x) => x.dangDung).length} học sinh</span>
        </div>
        <div className="hidden grid-cols-[2.5rem_minmax(10rem,1fr)_6rem_3.5rem_8rem_8.5rem_minmax(8rem,1fr)] gap-3 border-b border-slate-100 px-4 py-2 text-xs font-semibold text-slate-500 lg:grid">
          <span>STT</span><span>Họ và tên</span><span>Ngày sinh</span><span>GT</span><span>Chỗ ở</span><span>CCCD</span><span>Địa chỉ</span>
        </div>
        <ul className="divide-y divide-slate-100">
          {ds.map((h) => (
            <li key={h.id} className="px-4 py-2">
              <div className={`text-sm ${h.dangDung ? "" : "text-slate-400 line-through"}`}>
                <div className="lg:hidden">
                  <span className="inline-block w-8 text-slate-400">{h.stt ?? ""}</span><b className="font-medium">{h.hoTen}</b>
                  {h.doanVien && <span className="huy-hieu ml-2 bg-blue-100 text-doan">Đoàn viên</span>}
                  <div className="ml-8 text-xs text-slate-500">
                    {[h.ngaySinh && ngayVN(h.ngaySinh), h.gioiTinh, h.choO, h.ghiChu].filter(Boolean).join(" · ")}
                    {(h.cccd || h.diaChi) && <div>{[h.cccd && `CCCD ${h.cccd}`, h.diaChi].filter(Boolean).join(" · ")}</div>}
                  </div>
                </div>
                <div className="hidden grid-cols-[2.5rem_minmax(10rem,1fr)_6rem_3.5rem_8rem_8.5rem_minmax(8rem,1fr)] items-baseline gap-3 lg:grid">
                  <span className="text-slate-400">{h.stt ?? ""}</span>
                  <span className="min-w-0"><b className="font-medium">{h.hoTen}</b>
                    {h.doanVien && <span className="huy-hieu ml-2 bg-blue-100 text-doan">ĐV</span>}
                    {h.ghiChu && <span className="block truncate text-xs text-slate-500">{h.ghiChu}</span>}</span>
                  <span>{h.ngaySinh ? ngayVN(h.ngaySinh) : ""}</span>
                  <span>{h.gioiTinh ?? ""}</span>
                  <span className="truncate">{h.choO ?? ""}</span>
                  <span className={`tabular-nums ${h.cccd || !sua ? "" : "text-amber-700"}`}>{h.cccd ?? (sua ? "Thiếu" : "")}</span>
                  <span className="truncate text-slate-600" title={h.diaChi ?? ""}>{h.diaChi ?? ""}</span>
                </div>
              </div>
              {sua && (
                <details name="sua">
                  <summary className="sua cursor-pointer text-xs text-doan lg:ml-[3.25rem]">Sửa</summary>
                  <FormHanhDong action={hdSuaHocSinh} className="mt-2 space-y-3">
                    <input type="hidden" name="id" value={h.id} />
                    <OHocSinh h={h} />
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="dangDung" value="1" defaultChecked={h.dangDung} /> Còn học</label>
                      <NutGui className="nut-phu nut-nho">Lưu</NutGui>
                    </div>
                  </FormHanhDong>
                  <NutXoa action={hdXoaHocSinh} id={h.id} hoi={`Xóa học sinh ${h.hoTen}? Em đã có ghi nhận sẽ chuyển sang Ngừng.`} className="mt-2 block" />
                </details>
              )}
            </li>
          ))}
          {ds.length === 0 && <li className="px-4 py-4 text-sm text-slate-400">Chưa có học sinh.</li>}
        </ul>
      </section>
    </div>
  );
}
