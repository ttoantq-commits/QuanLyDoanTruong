import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachGiaoVien, phanCongTheoLop, SUA_GV, dongBoGvcn } from "@/lib/services/giao-vien";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonTuLuu } from "@/components/chon-tu-luu";
import { hdDatLopChuNhiem, hdNhapExcelGiaoVien, hdSuaGiaoVien, hdThemBoMon, hdThemGiaoVien, hdXoaBoMon, hdXoaGiaoVien } from "@/app/actions/giao-vien";
import { Icon } from "@/components/bieu-tuong";
import { NutXoa } from "@/components/nut-xoa";

export const metadata: Metadata = { title: "Giáo viên" };

export default async function TrangGiaoVien() {
  const p = await batBuocDangNhap();
  await dongBoGvcn(p).catch(() => {}); // vai trò GVCN của tài khoản luôn theo phân công chủ nhiệm
  if (!p.namHoc) return null;
  const sua = coVaiTro(p, ...SUA_GV);
  const [gv, pc] = await Promise.all([danhSachGiaoVien(p), phanCongTheoLop(p)]);
  const gvDung = gv.filter((g) => g.dangDung);
  const lopCn = new Map(pc.filter((l) => l.chuNhiem).map((l) => [l.chuNhiem!.giaoVienId, l.lopId]));
  const chonGv = (macDinh?: string, rong = "— Chọn giáo viên —") => (
    <select name="giaoVienId" className="o-nhap" defaultValue={macDinh ?? ""}>
      <option value="">{rong}</option>
      {gvDung.map((g) => <option key={g.id} value={g.id}>{g.hoTen}{g.mon ? ` (${g.mon})` : ""}</option>)}
    </select>
  );
  return (
    <div className="space-y-4">
      {sua && (
        <details className="khoi-tao the">
          <summary className="cursor-pointer font-bold text-doan">＋ Thêm giáo viên</summary>
          <div className="mt-3 space-y-2">
          <FormHanhDong action={hdThemGiaoVien} xoaSauKhiXong className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_11rem_minmax(0,1fr)_10rem_auto] lg:items-end">
              <div><label className="nhan">Họ và tên *</label><input name="hoTen" className="o-nhap" required maxLength={100} /></div>
              <div><label className="nhan">CCCD *</label><input name="cccd" className="o-nhap tabular-nums" required inputMode="numeric" pattern="\d{12}" title="12 chữ số" maxLength={12} /></div>
              <div><label className="nhan">Môn dạy *</label><input name="mon" className="o-nhap" required maxLength={100} /></div>
              <div><label className="nhan">Số điện thoại *</label><input name="dienThoai" className="o-nhap" required inputMode="tel" pattern="[0-9+ .\-]{8,15}" /></div>
              <NutGui className="nut-chinh lg:py-3">Thêm</NutGui>
            </div>
          </FormHanhDong>
          </div>
        </details>
      )}
      {sua && (
        <details className="khoi-tao the">
          <summary className="cursor-pointer font-bold text-doan">＋ Cập nhật theo file Excel</summary>
          <div className="mt-3 space-y-2">
          <p className="text-xs text-slate-500">Tải về, sửa / thêm dòng (cột CCCD bắt buộc), rồi tải lên.</p>
          <a href="/api/giao-vien-excel" className="nut-phu nut-nho"><Icon ten="tai-xuong" /> Tải danh sách mẫu</a>
          <FormHanhDong action={hdNhapExcelGiaoVien} xoaSauKhiXong className="flex flex-wrap items-center gap-2">
            <input type="file" name="file" required accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="block min-w-0 flex-1 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-doan" />
            <NutGui>Tải lên</NutGui>
          </FormHanhDong>
          </div>
        </details>
      )}

      <section className="the p-0">
        <div className="px-4 pt-3 font-bold">Danh sách giáo viên ({gv.length})</div>
        <div className="hidden grid-cols-[2.5rem_1fr_8.5rem_9rem_8.5rem_10rem] gap-3 border-b border-slate-100 py-2 pl-4 pr-16 text-xs font-semibold text-slate-500 md:grid">
          <span>STT</span><span>Họ và tên</span><span>CCCD</span><span>Môn</span><span>Điện thoại</span><span>Lớp chủ nhiệm</span>
        </div>
        <ul className="divide-y divide-slate-100">
          {gv.map((g, i) => {
            const tenLopCn = pc.find((l) => l.lopId === lopCn.get(g.id))?.tenLop;
            const chonCn = sua && g.dangDung && (
              <FormHanhDong tuLuu action={hdDatLopChuNhiem}>
                <input type="hidden" name="giaoVienId" value={g.id} />
                <input type="hidden" name="lopCu" value={lopCn.get(g.id) ?? ""} />
                <ChonTuLuu name="lopId" defaultValue={lopCn.get(g.id)} nhan={`Lớp chủ nhiệm của ${g.hoTen}`} className="o-nhap w-full py-1 text-sm">
                  <option value="">—</option>
                  {pc.map((l) => (
                    <option key={l.lopId} value={l.lopId}>{l.tenLop}{l.chuNhiem && l.chuNhiem.giaoVienId !== g.id ? ` (đang: ${l.chuNhiem.hoTen})` : ""}</option>
                  ))}
                </ChonTuLuu>
              </FormHanhDong>
            );
            return (
            <li key={g.id} className="relative px-4 py-2">
              <div className={`text-sm ${g.dangDung ? "" : "text-slate-400"}`}>
                <div className="pr-12 md:hidden">
                  <b className="font-medium">{g.hoTen}</b>
                  {tenLopCn && <span className="text-slate-500"> · {tenLopCn}</span>}
                  {!g.dangDung && <span className="huy-hieu ml-2 bg-slate-200">Ngừng</span>}
                </div>
                <div className="hidden grid-cols-[2.5rem_1fr_8.5rem_9rem_8.5rem_10rem] items-center gap-3 pr-12 md:grid">
                  <span className="text-slate-400">{i + 1}</span>
                  <span className="min-w-0"><b className="font-medium">{g.hoTen}</b>
                    {!g.dangDung && <span className="huy-hieu ml-2 bg-slate-200">Ngừng</span>}</span>
                  <span className={`tabular-nums ${g.cccd ? "" : "text-amber-700"}`}>{g.cccd ?? (sua ? "Thiếu" : "")}</span>
                  <span>{g.mon ?? ""}</span>
                  <span>{g.dienThoai ?? ""}</span>
                  {chonCn || <span>{tenLopCn ?? ""}</span>}
                </div>
              </div>
              {sua && (
                <details name="sua">
                  <summary className="sua absolute right-4 top-2 md:top-3.5 cursor-pointer list-none text-sm text-doan [&::-webkit-details-marker]:hidden">Sửa</summary>
                  <FormHanhDong tuLuu action={hdSuaGiaoVien} className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_9rem_10rem_10rem_auto_auto] lg:items-end">
                    <input type="hidden" name="id" value={g.id} />
                    <div><label className="nhan">Họ và tên *</label><input name="hoTen" defaultValue={g.hoTen} className="o-nhap" required maxLength={100} /></div>
                    <div><label className="nhan">CCCD *</label><input name="cccd" defaultValue={g.cccd ?? ""} className="o-nhap tabular-nums" required inputMode="numeric" pattern="\d{12}" title="12 chữ số" /></div>
                    <div><label className="nhan">Môn *</label><input name="mon" defaultValue={g.mon ?? ""} className="o-nhap" required maxLength={100} /></div>
                    <div><label className="nhan">Điện thoại *</label><input name="dienThoai" defaultValue={g.dienThoai ?? ""} className="o-nhap" required inputMode="tel" /></div>
                    <label className="flex items-center gap-1 pb-2 text-sm"><input type="checkbox" name="dangDung" value="1" defaultChecked={g.dangDung} /> Đang dùng</label>
                  </FormHanhDong>
                  {chonCn && <div className="mt-3 md:hidden"><label className="nhan">Lớp chủ nhiệm</label>{chonCn}</div>}
                  <NutXoa action={hdXoaGiaoVien} id={g.id} hoi={`Xóa giáo viên ${g.hoTen}?`} className="mt-3 block" />
                </details>
              )}
            </li>
            );
          })}
          {gv.length === 0 && <li className="px-4 py-4 text-sm text-slate-400">Chưa có giáo viên.</li>}
        </ul>
      </section>
      <details className="the p-0">
        <summary className="cursor-pointer px-4 py-3 font-bold">Giáo viên bộ môn theo lớp</summary>
                <ul className="mt-2 grid gap-px bg-slate-100 md:grid-cols-2 xl:grid-cols-3">
          {pc.map((l) => (
            <li key={l.lopId} className="space-y-2 bg-white px-4 py-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-base font-bold">{l.tenLop}</span>
                <span className="text-sm text-slate-500">GVCN: {l.chuNhiem?.hoTen ?? "—"}</span>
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
                  <summary className="sua cursor-pointer text-xs text-doan">+ Thêm GV bộ môn</summary>
                  <div className="mt-2 space-y-3 rounded-lg bg-slate-50 p-3">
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
      </details>
    </div>
  );
}
