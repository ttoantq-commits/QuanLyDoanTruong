import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachGiaoVien, phanCongTheoLop, SUA_GV } from "@/lib/services/giao-vien";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdDatChuNhiem, hdNhapExcelGiaoVien, hdSuaGiaoVien, hdThemBoMon, hdThemGiaoVien, hdXoaBoMon, hdXoaGiaoVien } from "@/app/actions/giao-vien";

export const metadata: Metadata = { title: "Giáo viên" };

export default async function TrangGiaoVien() {
  const p = await batBuocDangNhap();
  if (!p.namHoc) return null;
  const sua = coVaiTro(p, ...SUA_GV);
  const [gv, pc] = await Promise.all([danhSachGiaoVien(p), phanCongTheoLop(p)]);
  const gvDung = gv.filter((g) => g.dangDung);
  const chonGv = (macDinh?: string, rong = "— Chọn giáo viên —") => (
    <select name="giaoVienId" className="o-nhap" defaultValue={macDinh ?? ""}>
      <option value="">{rong}</option>
      {gvDung.map((g) => <option key={g.id} value={g.id}>{g.hoTen}{g.mon ? ` (${g.mon})` : ""}</option>)}
    </select>
  );
  return (
    <div className="space-y-4">
      {sua && (
        <section className="khoi-tao the">
          <h2 className="mb-3 font-bold">Thêm giáo viên</h2>
          <FormHanhDong action={hdThemGiaoVien} xoaSauKhiXong className="space-y-3">
            <label className="nhan">Mỗi dòng: Họ tên; Môn; Số điện thoại</label>
            <textarea name="danhSach" rows={3} className="o-nhap" placeholder={"Nguyễn Văn An; Toán; 0912345678\nTrần Thị Bình; Ngữ văn"} required />
            <NutGui>Thêm</NutGui>
          </FormHanhDong>
          <p className="mt-2 text-xs text-slate-500">Người đã có (trùng họ tên, cùng hoặc không có số điện thoại) sẽ được bỏ qua.</p>
        </section>
      )}
      {sua && (
        <section className="khoi-tao the space-y-2">
          <h2 className="font-bold">Cập nhật theo file Excel</h2>
          <p className="text-xs text-slate-500">Tải danh sách về, sửa / thêm dòng, rồi tải lên. Trùng người thì cập nhật, chưa có thì thêm.</p>
          <a href="/api/giao-vien-excel" className="nut-phu nut-nho">⬇ Tải danh sách (.xlsx)</a>
          <FormHanhDong action={hdNhapExcelGiaoVien} xoaSauKhiXong className="flex flex-wrap items-center gap-2">
            <input type="file" name="file" required accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="block min-w-0 flex-1 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-doan" />
            <NutGui>Tải lên</NutGui>
          </FormHanhDong>
        </section>
      )}

      <section className="the p-0">
        <div className="px-4 pt-3 font-bold">Danh sách giáo viên ({gv.length})</div>
        <div className="hidden grid-cols-[2.5rem_1fr_10rem_9rem_5rem] gap-3 border-b border-slate-100 px-4 py-2 text-xs font-semibold text-slate-500 md:grid">
          <span>STT</span><span>Họ và tên</span><span>Môn</span><span>Điện thoại</span><span />
        </div>
        <ul className="divide-y divide-slate-100">
          {gv.map((g, i) => (
            <li key={g.id} className="px-4 py-2">
              <div className={`grid grid-cols-[2rem_1fr_auto] items-baseline gap-x-3 text-sm md:grid-cols-[2.5rem_1fr_10rem_9rem_5rem] ${g.dangDung ? "" : "text-slate-400"}`}>
                <span className="text-slate-400">{i + 1}</span>
                <span className="min-w-0"><b className="font-semibold">{g.hoTen}</b>
                  {!g.dangDung && <span className="huy-hieu ml-2 bg-slate-200">Ngừng</span>}
                  <span className="block text-xs text-slate-500 md:hidden">{[g.mon, g.dienThoai].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="hidden md:block">{g.mon ?? ""}</span>
                <span className="hidden md:block">{g.dienThoai ?? ""}</span>
                {sua && (
                  <FormHanhDong action={hdXoaGiaoVien} className="text-right" xacNhan={`Xóa giáo viên ${g.hoTen}?`}>
                    <input type="hidden" name="id" value={g.id} />
                    <button type="submit" className="text-xs text-red-700 hover:underline">Xóa</button>
                  </FormHanhDong>
                )}
              </div>
              {sua && (
                <details name="sua">
                  <summary className="sua cursor-pointer text-xs text-doan md:ml-[3.25rem]">Sửa</summary>
                  <FormHanhDong action={hdSuaGiaoVien} className="mt-2 grid gap-3 sm:grid-cols-[1fr_10rem_10rem_auto_auto] sm:items-center">
                    <input type="hidden" name="id" value={g.id} />
                    <input name="hoTen" defaultValue={g.hoTen} className="o-nhap" required maxLength={100} />
                    <input name="mon" defaultValue={g.mon ?? ""} className="o-nhap" placeholder="Môn" maxLength={100} />
                    <input name="dienThoai" defaultValue={g.dienThoai ?? ""} className="o-nhap" placeholder="Số điện thoại" inputMode="tel" />
                    <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="dangDung" value="1" defaultChecked={g.dangDung} /> Đang dùng</label>
                    <NutGui className="nut-phu nut-nho">Lưu</NutGui>
                  </FormHanhDong>
                </details>
              )}
            </li>
          ))}
          {gv.length === 0 && <li className="px-4 py-4 text-sm text-slate-400">Chưa có giáo viên.</li>}
        </ul>
      </section>
      <section className="the p-0">
        <div className="px-4 pt-3 font-bold">Phân công theo lớp ({pc.length} lớp)</div>
                <ul className="mt-2 grid gap-px bg-slate-100 md:grid-cols-2 xl:grid-cols-3">
          {pc.map((l) => (
            <li key={l.lopId} className="space-y-2 bg-white px-4 py-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-base font-bold">{l.tenLop}</span>
                <span className="text-sm">GVCN: {l.chuNhiem ? <b>{l.chuNhiem.hoTen}</b> : <span className="text-amber-700">chưa có</span>}</span>
              </div>
              {l.boMon.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {l.boMon.map((b) => (
                    <li key={b.id} className="flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-xs">
                      <span><b>{b.mon ?? "Bộ môn"}</b>: {b.hoTen}</span>
                      {sua && (
                        <FormHanhDong action={hdXoaBoMon} className="inline" xacNhan={`Bỏ ${b.hoTen} khỏi lớp ${l.tenLop}?`}>
                          <input type="hidden" name="id" value={b.id} />
                          <button type="submit" className="rounded-full px-1.5 text-slate-500 hover:bg-slate-200" aria-label="Bỏ">✕</button>
                        </FormHanhDong>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {sua && (
                <details name="sua">
                  <summary className="sua cursor-pointer text-xs text-doan">Phân công giáo viên</summary>
                  <div className="mt-2 space-y-3 rounded-lg bg-slate-50 p-3">
                    <FormHanhDong action={hdDatChuNhiem} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                      <input type="hidden" name="lopId" value={l.lopId} />
                      <div><label className="nhan">Giáo viên chủ nhiệm</label>{chonGv(l.chuNhiem?.giaoVienId, "— Chưa có GVCN —")}</div>
                      <NutGui className="nut-phu">Lưu GVCN</NutGui>
                    </FormHanhDong>
                    <FormHanhDong action={hdThemBoMon} xoaSauKhiXong className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
                      <input type="hidden" name="lopId" value={l.lopId} />
                      <div><label className="nhan">Giáo viên bộ môn</label>{chonGv()}</div>
                      <div><label className="nhan">Môn</label><input name="mon" className="o-nhap" placeholder="Theo môn của GV" maxLength={100} /></div>
                      <NutGui className="nut-phu">Thêm</NutGui>
                    </FormHanhDong>
                  </div>
                </details>
              )}
            </li>
          ))}
          {pc.length === 0 && <li className="bg-white px-4 py-4 text-sm text-slate-400">Chưa có lớp. Thêm lớp ở mục Lớp trước.</li>}
        </ul>
      </section>

    </div>
  );
}
