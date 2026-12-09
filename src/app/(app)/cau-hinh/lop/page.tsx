import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachLop } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdSuaLop, hdTaoLop } from "@/app/actions/cau-hinh";

export const metadata: Metadata = { title: "Lớp" };

export default async function TrangLop() {
  const p = await batBuocDangNhap();
  if (!p.namHoc) return null;
  const sua = coVaiTro(p, "PHU_TRACH");
  const ds = await danhSachLop(p);
  return (
    <div className="space-y-4">
      {sua && (
        <section className="khoi-tao the">
          <h2 className="mb-2 font-bold">Thêm lớp</h2>
          <FormHanhDong action={hdTaoLop} xoaSauKhiXong className="space-y-3">
            <label className="nhan">Mỗi dòng một lớp; có thể ghi kèm sĩ số sau dấu chấm phẩy</label>
            <textarea name="danhSach" rows={5} className="o-nhap font-mono" placeholder={"10A1;42\n10A2;40\n11A1"} required />
            <NutGui>Thêm lớp</NutGui>
          </FormHanhDong>
        </section>
      )}
      <section className="the p-0">
        <div className="px-4 pt-3 font-bold">Danh sách lớp năm {p.namHoc.ten} ({ds.length})</div>
        <ul className="divide-y divide-slate-100">
          {ds.map((l) => (
            <li key={l.id} className="px-4 py-2">
              {sua ? (
                <FormHanhDong action={hdSuaLop} className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="id" value={l.id} />
                  <input name="ten" defaultValue={l.ten} className="o-nhap w-28 py-1.5" required maxLength={30} />
                  <input name="siSo" defaultValue={l.siSo ?? ""} className="o-nhap w-20 py-1.5" inputMode="numeric" placeholder="Sĩ số" />
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="dangDung" value="1" defaultChecked={l.dangDung} /> Đang dùng</label>
                  <span className="text-xs text-slate-400">Khối {l.khoi ?? "?"}</span>
                  <NutGui className="nut-phu nut-nho">Lưu</NutGui>
                </FormHanhDong>
              ) : (
                <span className={l.dangDung ? "" : "text-slate-400 line-through"}>{l.ten} {l.siSo != null && <span className="text-sm text-slate-500">· {l.siSo} HS</span>}</span>
              )}
            </li>
          ))}
          {ds.length === 0 && <li className="px-4 py-4 text-sm text-slate-400">Chưa có lớp.</li>}
        </ul>
      </section>
    </div>
  );
}
