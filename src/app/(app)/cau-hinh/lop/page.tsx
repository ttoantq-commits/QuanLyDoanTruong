import type { Metadata } from "next";
import { NutXoa } from "@/components/nut-xoa";
import { hdXoaLop } from "@/app/actions/cau-hinh";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachLop } from "@/lib/services/nam-hoc";
import { danhSachGiaoVien, phanCongTheoLop, dongBoGvcn } from "@/lib/services/giao-vien";
import { ChonTuLuu } from "@/components/chon-tu-luu";
import { ChonDieuHuong } from "@/components/chon-dieu-huong";
import { hdDatChuNhiem } from "@/app/actions/giao-vien";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdSuaLop, hdTaoLop } from "@/app/actions/cau-hinh";

export const metadata: Metadata = { title: "Lớp" };

export default async function TrangLop({ searchParams }: { searchParams: Promise<{ khoi?: string }> }) {
  const p = await batBuocDangNhap();
  await dongBoGvcn(p).catch(() => {}); // vai trò GVCN của tài khoản luôn theo phân công chủ nhiệm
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
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[10rem_minmax(0,1fr)_7rem_minmax(0,1.5fr)_auto] lg:items-end">
              <div className="sm:w-40 lg:w-auto"><label className="nhan">Tên lớp *</label><input name="ten" className="o-nhap" required maxLength={30} pattern="\S+" placeholder="10A1" /></div>
              <div>
                <label className="nhan">Khối *</label>
                <select name="khoi" className="o-nhap" required defaultValue="">
                  <option value="" disabled>Chọn</option>
                  {[6, 7, 8, 9, 10, 11, 12].map((k) => <option key={k} value={k}>Khối {k}</option>)}
                </select>
              </div>
              <div className="sm:w-28 lg:w-auto"><label className="nhan">Sĩ số *</label><input name="siSo" className="o-nhap" required inputMode="numeric" pattern="\d{1,3}" /></div>
              <div>
                <label className="nhan">GVCN</label>
                <select name="gvcn" className="o-nhap" defaultValue="">
                  <option value="">Chưa phân</option>
                  {gv.map((g) => <option key={g.id} value={g.id}>{g.hoTen}</option>)}
                </select>
              </div>
              <NutGui className="nut-chinh lg:py-3">Thêm lớp</NutGui>
            </div>
          </FormHanhDong>
          </div>
        </details>
      )}
      <section className="the p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3 md:border-0 md:pb-0">
          <div className="mr-auto font-bold">Danh sách lớp năm {p.namHoc.ten} ({ds.length})</div>
          <div>
            <ChonDieuHuong ngang nhan="Khối" chon={`/cau-hinh/lop${khoi ? `?khoi=${khoi}` : ""}`}
              ds={[{ href: "/cau-hinh/lop", ten: "Tất cả" }, ...dsKhoi.map((k) => ({ href: `/cau-hinh/lop?khoi=${k}`, ten: `Khối ${k}` }))]} />
          </div>
        </div>
        <div className="hidden grid-cols-[5rem_4rem_1fr] gap-3 border-b border-slate-100 py-2 pl-4 pr-16 text-xs font-semibold text-slate-500 md:grid">
          <span>Lớp</span><span>Sĩ số</span><span>Giáo viên chủ nhiệm</span>
        </div>
        <ul className="divide-y divide-slate-100">
          {ds.map((l) => {
            const chonCn = sua && (
              <FormHanhDong tuLuu action={hdDatChuNhiem}>
                <input type="hidden" name="lopId" value={l.id} />
                <ChonTuLuu name="giaoVienId" defaultValue={cn.get(l.id)} nhan={`GVCN lớp ${l.ten}`} className="o-nhap w-full max-w-sm py-1 text-sm">
                  <option value="">— Chưa có GVCN —</option>
                  {gv.map((g) => <option key={g.id} value={g.id}>{g.hoTen}{lopCuaGv.has(g.id) && lopCuaGv.get(g.id) !== l.ten ? ` (đang CN ${lopCuaGv.get(g.id)})` : ""}</option>)}
                </ChonTuLuu>
              </FormHanhDong>
            );
            return (
            <li key={l.id} className="relative px-4 py-2">
              <div className={`text-sm ${l.dangDung ? "" : "text-slate-400 line-through"}`}>
                <div className="pr-12 md:hidden">
                  <b className="font-medium">{l.ten}</b>
                  {tenCn.get(l.id) && <span className="text-slate-500"> · {tenCn.get(l.id)}</span>}
                </div>
                <div className="hidden grid-cols-[5rem_4rem_1fr] items-center gap-3 pr-12 md:grid">
                  <b className="font-medium">{l.ten}</b>
                  <span>{l.siSo ?? ""}</span>
                  {chonCn || <span>{tenCn.get(l.id) ?? "—"}</span>}
                </div>
              </div>
              {sua && (
                <details name="sua">
                  <summary className="sua absolute right-4 top-2 cursor-pointer list-none text-sm text-doan md:top-3.5 [&::-webkit-details-marker]:hidden">Sửa</summary>
                  <FormHanhDong tuLuu action={hdSuaLop} className="mt-2 grid gap-3 sm:flex sm:flex-wrap sm:items-end">
                    <input type="hidden" name="id" value={l.id} />
                    <div className="sm:w-40"><label className="nhan">Tên lớp *</label><input name="ten" defaultValue={l.ten} className="o-nhap" required maxLength={30} /></div>
                    <div className="sm:w-28"><label className="nhan">Sĩ số *</label><input name="siSo" defaultValue={l.siSo ?? ""} className="o-nhap" inputMode="numeric" required /></div>
                    <label className="flex items-center gap-1 pb-2 text-sm"><input type="checkbox" name="dangDung" value="1" defaultChecked={l.dangDung} /> Đang dùng</label>
                  </FormHanhDong>
                  {chonCn && <div className="mt-3 md:hidden"><label className="nhan">Giáo viên chủ nhiệm</label>{chonCn}</div>}
                  <NutXoa action={hdXoaLop} id={l.id} hoi={`Xóa lớp ${l.ten}? Lớp đã có điểm sẽ chuyển sang Ngừng.`} className="mt-3 block" />
                </details>
              )}
            </li>
            );
          })}
          {ds.length === 0 && <li className="px-4 py-4 text-sm text-slate-400">Chưa có lớp.</li>}
        </ul>
      </section>
    </div>
  );
}
