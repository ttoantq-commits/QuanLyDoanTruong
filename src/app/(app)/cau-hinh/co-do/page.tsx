import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachCoDo, danhSachLop, taiKhoanCoDo } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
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
  const [ds, lop, tk] = await Promise.all([danhSachCoDo(p), danhSachLop(p, true), taiKhoanCoDo(p)]);
  return (
    <div className="space-y-4">
      {sua && (
        <section className="the">
          <h2 className="mb-2 font-bold">Thêm thành viên đội cờ đỏ</h2>
          <FormHanhDong action={hdThemCoDo} xoaSauKhiXong className="grid gap-2 sm:grid-cols-[8rem_1fr_1fr_auto] sm:items-end">
            <div>
              <label className="nhan">Lớp</label>
              <select name="lopId" className="o-nhap" required defaultValue="">
                <option value="" disabled>—</option>
                {lop.map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
              </select>
            </div>
            <div><label className="nhan">Họ tên học sinh</label><input name="hoTen" className="o-nhap" required maxLength={100} /></div>
            <div><label className="nhan">Tài khoản đăng nhập (vai trò Cờ đỏ)</label><ChonTk tk={tk} /></div>
            <NutGui>Thêm</NutGui>
          </FormHanhDong>
          <p className="mt-2 text-xs text-slate-500">Tài khoản cờ đỏ do Quản trị trường tạo ở mục Tài khoản (vai trò Cờ đỏ). Cờ đỏ chỉ nhập điểm được cho lớp được phân công.</p>
        </section>
      )}
      <section className="the p-0">
        <div className="px-4 pt-3 font-bold">Đội cờ đỏ ({ds.length})</div>
        <ul className="divide-y divide-slate-100">
          {ds.map((c) => (
            <li key={c.id} className="px-4 py-2">
              <div className="text-sm"><span className="font-semibold">{c.tenLop}</span> · {c.hoTen}
                {c.tenDangNhap ? <span className="text-slate-500"> · {c.tenDangNhap}</span> : <span className="text-amber-700"> · chưa gắn tài khoản</span>}
                {!c.dangDung && <span className="huy-hieu ml-2 bg-slate-200">Ngừng</span>}
              </div>
              {sua && (
                <details>
                  <summary className="cursor-pointer text-xs text-doan">Sửa</summary>
                  <FormHanhDong action={hdSuaCoDo} className="mt-1 grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-center">
                    <input type="hidden" name="id" value={c.id} />
                    <input name="hoTen" defaultValue={c.hoTen} className="o-nhap" required />
                    <ChonTk tk={tk} macDinh={c.nguoiDungId} />
                    <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="dangDung" value="1" defaultChecked={c.dangDung} /> Đang dùng</label>
                    <NutGui className="nut-phu nut-nho">Lưu</NutGui>
                  </FormHanhDong>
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
