import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachGiaoVien, phanCongTheoLop, SUA_GV } from "@/lib/services/giao-vien";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdDatChuNhiem, hdSuaGiaoVien, hdThemBoMon, hdThemGiaoVien, hdXoaBoMon } from "@/app/actions/giao-vien";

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
            <label className="nhan">Mỗi dòng một giáo viên: Họ tên; Môn dạy; Số điện thoại (môn và số điện thoại có thể bỏ trống)</label>
            <textarea name="danhSach" rows={4} className="o-nhap" placeholder={"Nguyễn Văn An; Toán; 0912345678\nTrần Thị Bình; Ngữ văn"} required />
            <NutGui>Thêm giáo viên</NutGui>
          </FormHanhDong>
        </section>
      )}

      <section className="the p-0">
        <div className="px-4 pt-3 font-bold">Phân công theo lớp ({pc.length} lớp)</div>
        <p className="px-4 pt-1 text-xs text-slate-500">Mỗi lớp có một giáo viên chủ nhiệm (GVCN) và nhiều giáo viên bộ môn.</p>
        <ul className="divide-y divide-slate-100">
          {pc.map((l) => (
            <li key={l.lopId} className="space-y-2 px-4 py-3">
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
          {pc.length === 0 && <li className="px-4 py-4 text-sm text-slate-400">Chưa có lớp. Thêm lớp ở mục Lớp trước.</li>}
        </ul>
      </section>

      <section className="the p-0">
        <div className="px-4 pt-3 font-bold">Danh sách giáo viên ({gv.length})</div>
        <ul className="divide-y divide-slate-100">
          {gv.map((g) => (
            <li key={g.id} className="px-4 py-2">
              <div className="text-sm"><span className="font-semibold">{g.hoTen}</span>
                {g.mon && <span className="text-slate-500"> · {g.mon}</span>}
                {g.dienThoai && <span className="text-slate-500"> · {g.dienThoai}</span>}
                {!g.dangDung && <span className="huy-hieu ml-2 bg-slate-200">Ngừng</span>}
              </div>
              {sua && (
                <details name="sua">
                  <summary className="sua cursor-pointer text-xs text-doan">Sửa</summary>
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
    </div>
  );
}
