import type { Metadata } from "next";
import { NutXoa } from "@/components/nut-xoa";
import { hdXoaLop } from "@/app/actions/cau-hinh";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachLop } from "@/lib/services/nam-hoc";
import { danhSachGiaoVien, phanCongTheoLop } from "@/lib/services/giao-vien";
import { ChonTuLuu } from "@/components/chon-tu-luu";
import { ChonDieuHuong } from "@/components/chon-dieu-huong";
import { hdDatChuNhiem } from "@/app/actions/giao-vien";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdSuaLop, hdTaoLop } from "@/app/actions/cau-hinh";

export const metadata: Metadata = { title: "Lớp" };

export default async function TrangLop({ searchParams }: { searchParams: Promise<{ khoi?: string }> }) {
  const p = await batBuocDangNhap();
  if (!p.namHoc) return null;
  const sua = coVaiTro(p, "PHU_TRACH");
  const tatCa = await danhSachLop(p);
  const { khoi } = await searchParams;
  const dsKhoi = [...new Set(tatCa.map((l) => l.khoi).filter((k): k is number => k != null))].sort((a, b) => a - b);
  const ds = tatCa.filter((l) => !khoi || String(l.khoi) === khoi);
  const [gv, pc] = await Promise.all([sua ? danhSachGiaoVien(p, true) : Promise.resolve([]), phanCongTheoLop(p)]);
  const cn = new Map(pc.filter((l) => l.chuNhiem).map((l) => [l.lopId, l.chuNhiem!.giaoVienId]));
  const tenCn = new Map(pc.filter((l) => l.chuNhiem).map((l) => [l.lopId, l.chuNhiem!.hoTen]));
  const lopCuaGv = new Map(pc.filter((l) => l.chuNhiem).map((l) => [l.chuNhiem!.giaoVienId, l.tenLop]));
  return (
    <div className="space-y-4">
      {sua && (
        <details className="khoi-tao the">
          <summary className="cursor-pointer font-bold text-doan">＋ Thêm lớp</summary>
          <div className="mt-3 space-y-2">
          <FormHanhDong action={hdTaoLop} xoaSauKhiXong className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div><label className="nhan">Tên lớp *</label><input name="ten" className="o-nhap" required maxLength={30} pattern="\S+" placeholder="10A1" /></div>
              <div>
                <label className="nhan">Khối *</label>
                <select name="khoi" className="o-nhap" required defaultValue="">
                  <option value="" disabled>Chọn</option>
                  {[6, 7, 8, 9, 10, 11, 12].map((k) => <option key={k} value={k}>Khối {k}</option>)}
                </select>
              </div>
              <div><label className="nhan">Sĩ số *</label><input name="siSo" className="o-nhap" required inputMode="numeric" pattern="\d{1,3}" /></div>
              <div>
                <label className="nhan">GVCN</label>
                <select name="gvcn" className="o-nhap" defaultValue="">
                  <option value="">Chưa phân</option>
                  {gv.map((g) => <option key={g.id} value={g.id}>{g.hoTen}</option>)}
                </select>
              </div>
            </div>
            <NutGui>Thêm lớp</NutGui>
          </FormHanhDong>
          </div>
        </details>
      )}
      <section className="the p-0">
        <div className="flex flex-wrap items-end gap-3 px-4 pt-3">
          <div className="mr-auto font-bold">Danh sách lớp năm {p.namHoc.ten} ({ds.length})</div>
          <div className="w-40">
            <ChonDieuHuong nhan="Khối" chon={`/cau-hinh/lop${khoi ? `?khoi=${khoi}` : ""}`}
              ds={[{ href: "/cau-hinh/lop", ten: "Tất cả" }, ...dsKhoi.map((k) => ({ href: `/cau-hinh/lop?khoi=${k}`, ten: `Khối ${k}` }))]} />
          </div>
        </div>
        <div className="hidden grid-cols-[5rem_4rem_1fr_3rem] gap-3 border-b border-slate-100 px-4 py-2 text-xs font-semibold text-slate-500 sm:grid">
          <span>Lớp</span><span>Sĩ số</span><span>Giáo viên chủ nhiệm</span><span />
        </div>
        <ul className="divide-y divide-slate-100">
          {ds.map((l) => (
            <li key={l.id} className="px-4 py-2">
              <div className={`grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[5rem_4rem_1fr_3rem] ${l.dangDung ? "" : "text-slate-400 line-through"}`}>
                <b>{l.ten}</b>
                <span className="text-slate-500 sm:hidden">{l.siSo != null ? `${l.siSo} HS` : ""}</span>
                <span className="hidden sm:block">{l.siSo ?? ""}</span>
                {sua ? (
                  <FormHanhDong action={hdDatChuNhiem} className="col-span-3 sm:col-span-1">
                    <input type="hidden" name="lopId" value={l.id} />
                    <ChonTuLuu name="giaoVienId" defaultValue={cn.get(l.id)} nhan={`GVCN lớp ${l.ten}`} className="o-nhap max-w-sm py-1 text-sm">
                      <option value="">— Chưa có GVCN —</option>
                      {gv.map((g) => <option key={g.id} value={g.id}>{g.hoTen}{lopCuaGv.has(g.id) && lopCuaGv.get(g.id) !== l.ten ? ` (đang CN ${lopCuaGv.get(g.id)})` : ""}</option>)}
                    </ChonTuLuu>
                  </FormHanhDong>
                ) : <span className="col-span-3 sm:col-span-1">{tenCn.get(l.id) ?? "—"}</span>}
                {sua && (
                  <details name="sua" className="col-span-3 row-start-1 justify-self-end sm:col-span-1 sm:row-start-auto [&[open]]:col-span-full [&[open]]:justify-self-stretch">
                    <summary className="sua cursor-pointer text-right text-xs text-doan">Sửa</summary>
                    <FormHanhDong action={hdSuaLop} className="mt-2 flex flex-wrap items-center gap-3">
                      <input type="hidden" name="id" value={l.id} />
                      <input name="ten" defaultValue={l.ten} className="o-nhap w-28 py-1.5" required maxLength={30} />
                      <input name="siSo" defaultValue={l.siSo ?? ""} className="o-nhap w-20 py-1.5" inputMode="numeric" placeholder="Sĩ số" required />
                      <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="dangDung" value="1" defaultChecked={l.dangDung} /> Đang dùng</label>
                      <NutGui className="nut-phu nut-nho">Lưu</NutGui>
                      <NutXoa action={hdXoaLop} id={l.id} hoi={`Xóa lớp ${l.ten}? Lớp đã có điểm sẽ chuyển sang Ngừng.`} />
                    </FormHanhDong>
                  </details>
                )}
              </div>
            </li>
          ))}
          {ds.length === 0 && <li className="px-4 py-4 text-sm text-slate-400">Chưa có lớp.</li>}
        </ul>
      </section>
    </div>
  );
}
