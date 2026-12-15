import type { Metadata } from "next";
import { NutXoa } from "@/components/nut-xoa";
import { hdXoaCoDo } from "@/app/actions/cau-hinh";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachCoDo, danhSachLop, taiKhoanCoDo } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonHocSinhLop } from "@/components/chon-hoc-sinh-lop";
import { tenHocSinhTheoLop } from "@/lib/services/hoc-sinh";
import { hdSuaCoDo, hdThemCoDo } from "@/app/actions/cau-hinh";

export const metadata: Metadata = { title: "Đội cờ đỏ" };

function ChonTk({ tk, macDinh }: { tk: { id: string; hoTen: string; tenDangNhap: string }[]; macDinh?: string | null }) {
  return (
    <select name="nguoiDungId" className="o-nhap" defaultValue={macDinh ?? ""}>
      <option value="">— Chưa gắn tài khoản —</option>
      {tk.map((t) => <option key={t.id} value={t.id}>{t.hoTen} ({t.tenDangNhap})</option>)}
    </select>
  );
}

export default async function TrangCoDo() {
  const p = await batBuocDangNhap();
  if (!p.namHoc) return null;
  const sua = coVaiTro(p, "PHU_TRACH");
  const [ds, lop, tk, hs] = await Promise.all([danhSachCoDo(p), danhSachLop(p, true), taiKhoanCoDo(p), sua ? tenHocSinhTheoLop(p) : []]);
  const tienTo = p.truong.ma.toLowerCase();
  return (
    <div className="space-y-4">
      {sua && (
        <details className="khoi-tao the">
          <summary className="cursor-pointer font-bold text-doan">＋ Thêm thành viên đội cờ đỏ</summary>
          <div className="mt-3 space-y-2">
          <FormHanhDong action={hdThemCoDo} xoaSauKhiXong className="space-y-3">
            <ChonHocSinhLop lop={lop} hocSinh={hs} taiKhoan={{ ds: tk, tienTo, matKhauMacDinh: `${tienTo}@${new Date().getFullYear()}` }} />
            <NutGui className="nut-chinh w-full lg:w-auto">Thêm</NutGui>
          </FormHanhDong>
          
          </div>
        </details>
      )}
      <section className="the p-0">
        <div className="px-4 pt-3 font-bold">Đội cờ đỏ ({ds.length})</div>
        <ul className="divide-y divide-slate-100">
          {ds.map((c) => (
            <li key={c.id} className="relative px-4 py-2">
              <div className="pr-12 text-sm"><span className="font-semibold">{c.tenLop}</span> · {c.hoTen}
                {c.tenDangNhap ? <span className="text-slate-500"> · {c.tenDangNhap}</span> : <span className="text-amber-700"> · chưa gắn tài khoản</span>}
                {!c.dangDung && <span className="huy-hieu ml-2 bg-slate-200">Ngừng</span>}
              </div>
              {sua && (
                <details name="sua">
                  <summary className="sua absolute right-4 top-2 cursor-pointer list-none text-sm text-doan [&::-webkit-details-marker]:hidden">Sửa</summary>
                  <FormHanhDong tuLuu action={hdSuaCoDo} className="mt-2 grid gap-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] lg:items-center">
                    <input type="hidden" name="id" value={c.id} />
                    <ChonHocSinhLop lop={lop} hocSinh={hs} lopCoDinh={c.lopId} tenMacDinh={c.hoTen} />
                    <ChonTk tk={tk} macDinh={c.nguoiDungId} />
                    <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="dangDung" value="1" defaultChecked={c.dangDung} /> Đang dùng</label>
                  </FormHanhDong>
                  <NutXoa action={hdXoaCoDo} id={c.id} hoi={`Xóa ${c.hoTen} khỏi đội cờ đỏ?`} className="mt-2 block" />
                </details>
              )}
            </li>
          ))}
          {ds.length === 0 && <li className="px-4 py-4 text-sm text-slate-400">Chưa có cờ đỏ.</li>}
        </ul>
      </section>
    </div>
  );
}
