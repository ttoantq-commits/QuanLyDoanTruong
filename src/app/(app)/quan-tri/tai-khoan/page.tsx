import type { Metadata } from "next";
import { NHOM_TK } from "@/lib/services/tai-khoan-nguoi";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachLopChoGvcn, danhSachTaiKhoan, emailCacTaiKhoan } from "@/lib/services/tai-khoan";
import { TEN_VAI_TRO } from "@/lib/vai-tro";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import {
  hanhDongDatEmail, hanhDongDatLaiMatKhau, hanhDongGanVaiTro, hanhDongKhoa, hanhDongSuaHoTen, hanhDongThuHoiVaiTro,
} from "@/app/actions/tai-khoan";
import { ChonVaiTro } from "./chon-vai-tro";
import { FormTaoTaiKhoan } from "./form-tao";
import { matKhauMacDinh, nguoiDeChon } from "@/lib/services/tai-khoan-nguoi";
import { Icon } from "@/components/bieu-tuong";

export const metadata: Metadata = { title: "Tài khoản" };

export default async function TrangTaiKhoan() {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "QUAN_TRI_TRUONG")) {
    return <p className="the text-sm">Chỉ Quản trị trường được quản lý tài khoản.</p>;
  }
  const [ds, lop, emails, nguoi] = await Promise.all([danhSachTaiKhoan(p), danhSachLopChoGvcn(p), emailCacTaiKhoan(p), nguoiDeChon(p)]);
  return (
    <div className="space-y-5">
      <section className="the">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold">Tài khoản</h1>
          <form action="/api/tai-khoan-excel" method="get" className="flex flex-wrap items-center gap-2">
            <select name="nhom" className="o-nhap w-auto py-1.5 text-sm" defaultValue="TAT_CA" aria-label="Nhóm tài khoản">
              {Object.entries(NHOM_TK).map(([ma, ten]) => <option key={ma} value={ma}>{ten}</option>)}
            </select>
            <button type="submit" className="nut-phu nut-nho"><Icon ten="tai-xuong" /> Xuất Excel</button>
          </form>
        </div>
        <details>
          <summary className="cursor-pointer font-bold text-doan">＋ Tạo tài khoản mới</summary>
          <div className="mt-3">
            <FormTaoTaiKhoan tienTo={p.truong.ma.toLowerCase()} giaoVien={nguoi.giaoVien} hocSinh={nguoi.hocSinh} lop={lop}
              matKhauMacDinh={matKhauMacDinh(p.truong.ma)} />
          </div>
        </details>
      </section>

      <section>
        <h2 className="mb-2 text-base font-bold">Danh sách tài khoản ({ds.length})</h2>
        <div className="the hidden grid-cols-[minmax(14rem,1fr)_minmax(0,1.5fr)_7rem_6rem] gap-4 rounded-b-none px-4 py-2 text-xs font-semibold text-slate-500 lg:grid">
          <span>Họ tên · Tên đăng nhập</span><span>Vai trò</span><span>Tình trạng</span><span />
        </div>
        <ul className="space-y-3 lg:space-y-0 lg:divide-y lg:divide-slate-100 lg:overflow-hidden lg:rounded-b-xl lg:border lg:border-t-0 lg:border-slate-200 lg:bg-white">
          {ds.map((t) => (
            <li key={t.id} className="the relative lg:grid lg:grid-cols-[minmax(14rem,1fr)_minmax(0,1.5fr)_7rem_6rem] lg:items-center lg:gap-x-4 lg:rounded-none lg:border-0 lg:px-4 lg:py-2.5 lg:shadow-none">
              <div className="flex flex-wrap items-start justify-between gap-3 lg:block">
                <div>
                  <div className="font-semibold">{t.hoTen}</div>
                  <div className="text-sm text-slate-500">{t.tenDangNhap}{t.laAi ? ` · ${t.laAi}` : ""}</div>
                </div>
                <div className="flex flex-wrap gap-1 lg:mt-1">
                  {!t.kichHoat && <span className="huy-hieu bg-red-100 text-red-700 lg:hidden">Khóa</span>}
                  {t.phaiDoiMk && <span className="huy-hieu bg-amber-100 text-amber-800">{t.mkMacDinh ? "Còn mật khẩu mặc định" : "Chưa đổi mật khẩu tạm"}</span>}
                  {t.id === p.nguoiDung.id && <span className="huy-hieu bg-blue-100 text-blue-800">Bạn</span>}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 lg:mt-0">
                {t.vaiTro.length === 0 && <span className="text-sm italic text-slate-400">Chưa có vai trò</span>}
                {t.vaiTro.map((v) => (
                  <FormHanhDong key={v.id} action={hanhDongThuHoiVaiTro} className="inline-flex flex-col"
                    xacNhan={`Thu hồi vai trò ${TEN_VAI_TRO[v.vaiTro]} của ${t.hoTen}?`}>
                    <input type="hidden" name="vaiTroId" value={v.id} />
                    <span className="huy-hieu gap-1 bg-slate-100 text-slate-800">
                      {TEN_VAI_TRO[v.vaiTro]}{v.tenLop ? ` ${v.tenLop}` : ""}
                      <button type="submit" className="ml-1 text-slate-400 hover:text-red-600" aria-label="Thu hồi">✕</button>
                    </span>
                  </FormHanhDong>
                ))}
              </div>
              <span className="hidden text-sm lg:block">{t.kichHoat ? <span className="text-green-700">Hoạt động</span> : <span className="font-medium text-red-700">Khóa</span>}</span>
              <details name="sua" className="[&[open]]:col-span-full">
                <summary className="sua absolute right-4 top-3 cursor-pointer list-none text-sm font-medium text-doan [&::-webkit-details-marker]:hidden">Thao tác</summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  <FormHanhDong tuLuu xoaSauKhiXong action={hanhDongGanVaiTro} className="space-y-3 rounded-lg bg-slate-50 p-3">
                    <input type="hidden" name="id" value={t.id} />
                    <div className="text-sm font-medium">Gán thêm vai trò</div>
                    <ChonVaiTro lop={lop} nhieu={false} />
                  </FormHanhDong>
                  <FormHanhDong tuLuu action={hanhDongSuaHoTen} className="space-y-3 rounded-lg bg-slate-50 p-3">
                    <input type="hidden" name="id" value={t.id} />
                    <div className="text-sm font-medium">Sửa họ tên</div>
                    <input name="hoTen" className="o-nhap" defaultValue={t.hoTen} required maxLength={100} />
                  </FormHanhDong>
                  <FormHanhDong action={hanhDongDatLaiMatKhau} className="space-y-3 rounded-lg bg-slate-50 p-3"
                    xacNhan={`Đặt lại mật khẩu cho ${t.hoTen}? Người này sẽ bị đăng xuất khỏi mọi thiết bị.`}>
                    <input type="hidden" name="id" value={t.id} />
                    <div className="text-sm font-medium">Đặt lại mật khẩu</div>
                    <div className="flex items-center gap-2">
                      <input name="matKhauMoi" type="text" className="o-nhap min-w-0 flex-1" maxLength={200} autoComplete="off"
                        placeholder="Để trống = tự tạo" />
                      <NutGui className="nut-phu nut-nho shrink-0">Đặt lại mật khẩu</NutGui>
                    </div>
                  </FormHanhDong>
                  <FormHanhDong tuLuu action={hanhDongDatEmail} className="space-y-3 rounded-lg bg-slate-50 p-3">
                    <input type="hidden" name="id" value={t.id} />
                    <div className="text-sm font-medium">Email (để tự lấy lại mật khẩu khi quên)</div>
                    <input name="email" type="email" className="o-nhap" maxLength={254} defaultValue={emails[t.id] ?? ""} placeholder="ten@gmail.com" />
                  </FormHanhDong>
                  {t.id !== p.nguoiDung.id && (
                    <FormHanhDong action={hanhDongKhoa} className="space-y-3 rounded-lg bg-slate-50 p-3"
                      xacNhan={t.kichHoat ? `Khóa tài khoản ${t.hoTen}? Người này bị đăng xuất ngay.` : undefined}>
                      <input type="hidden" name="id" value={t.id} />
                      <input type="hidden" name="khoa" value={t.kichHoat ? "1" : "0"} />
                      <div className="text-sm font-medium">{t.kichHoat ? "Khóa tài khoản" : "Mở khóa tài khoản"}</div>
                      <NutGui className={t.kichHoat ? "nut-nguy nut-nho" : "nut-phu nut-nho"}>{t.kichHoat ? "Khóa" : "Mở khóa"}</NutGui>
                    </FormHanhDong>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
