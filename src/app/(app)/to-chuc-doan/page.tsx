import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { type ThanhVienDoan, CHI_HOC_SINH, CHUC_VU, NHAN_CHUC_VU, SUA_TCD, XEM_TCD, danhSachToChucDoan } from "@/lib/services/to-chuc-doan";
import { danhSachGiaoVien } from "@/lib/services/giao-vien";
import { danhSachLop } from "@/lib/services/nam-hoc";
import { tenHocSinhTheoLop } from "@/lib/services/hoc-sinh";
import { KhungChucVu } from "@/components/form-chuc-vu";
import { FormNhiemVu } from "@/components/form-nhiem-vu";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { hdBoNhiemVu } from "@/app/actions/giao-vien";
import {
  NHIEM_VU, NV_CHI_GV, NV_CHI_HS, TEN_NHIEM_VU, danhSachNhiemVuNguoi, matKhauMacDinh, nguoiDeChon,
} from "@/lib/services/tai-khoan-nguoi";
import { ngayVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Tổ chức Đoàn" };

const laCanSu = (c: string) => (CHI_HOC_SINH as string[]).includes(c);

function Bang({ tieuDe, ds, loc }: { tieuDe: string; ds: ThanhVienDoan[]; loc: (c: string) => boolean }) {
  return (
    <section className="the p-0">
      <div className="px-4 pt-3 font-bold">{tieuDe} ({ds.length})</div>
      <ul className="divide-y divide-slate-100">
        {ds.map((t) => (
          <li key={`${t.loai}:${t.nguoiId}`} className="px-4 py-2 text-sm">
            <div><span className="font-semibold">{t.hoTen}</span>
              <span className="text-slate-500"> · {t.loai === "GV" ? "Giáo viên" : `Học sinh lớp ${t.tenLop}`}</span></div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {t.chucVu.map((c, i) => loc(c) && <span key={c} className="huy-hieu bg-blue-50 text-doan">{t.tenChucVu[i]}</span>)}
            </div>
          </li>
        ))}
        {ds.length === 0 && <li className="px-4 py-4 text-slate-400">Chưa có.</li>}
      </ul>
    </section>
  );
}

export default async function TrangToChucDoan() {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, ...XEM_TCD)) return <p className="the text-sm">Bạn không có quyền xem tổ chức Đoàn.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const sua = coVaiTro(p, ...SUA_TCD);
  const [ds, gv, lop, hs, nvDs, nguoi] = await Promise.all([
    danhSachToChucDoan(p),
    sua ? danhSachGiaoVien(p, true) : [],
    sua ? danhSachLop(p, true) : [],
    sua ? tenHocSinhTheoLop(p) : [],
    danhSachNhiemVuNguoi(p),
    sua ? nguoiDeChon(p) : { giaoVien: [], hocSinh: [] },
  ]);
  const laQtt = coVaiTro(p, "QUAN_TRI_TRUONG");
  const nhiemVu = NHIEM_VU.filter((m) => m !== "QUAN_TRI_TRUONG" || laQtt)
    .map((ma) => ({ ma, nhan: TEN_NHIEM_VU[ma], chiHs: NV_CHI_HS.includes(ma), chiGv: NV_CHI_GV.includes(ma) }));
  const daCo = Object.fromEntries(ds.map((t) => [`${t.loai}:${t.nguoiId}`, t.chucVu]));
  const chucVu = CHUC_VU.map((ma) => ({ ma, nhan: NHAN_CHUC_VU[ma], chiHs: CHI_HOC_SINH.includes(ma) }));
  const doan = ds.filter((t) => t.chucVu.some((c) => !CHI_HOC_SINH.includes(c)));
  const canSu = ds.filter((t) => t.chucVu.some((c) => CHI_HOC_SINH.includes(c)));
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">Tổ chức Đoàn</h1>
      {sua && (
        <details className="khoi-tao the">
          <summary className="cursor-pointer font-bold text-doan">＋ Gán chức vụ</summary>
          <div className="mt-3 space-y-2">
          <KhungChucVu chucVu={chucVu} giaoVien={gv} lop={lop} hocSinh={hs} daCo={daCo} />
          </div>
        </details>
      )}
      {sua && (
        <details className="khoi-tao the">
          <summary className="cursor-pointer font-bold text-doan">＋ Giao nhiệm vụ</summary>
          <div className="mt-3 space-y-2">
          <p className="mb-3 text-sm text-slate-500">Giao nhiệm vụ là hệ thống tự tạo tài khoản (nếu người đó chưa có) và cấp quyền phù hợp. Danh sách tài khoản xuất Excel ở Quản trị › Tài khoản.</p>
          <FormNhiemVu nhiemVu={nhiemVu} giaoVien={nguoi.giaoVien} hocSinh={nguoi.hocSinh} lop={lop} matKhauMacDinh={matKhauMacDinh(p.truong.ma)} />
          </div>
        </details>
      )}
      <Bang tieuDe="Ban chấp hành, bí thư chi đoàn" ds={doan} loc={(c) => !laCanSu(c)} />
      <Bang tieuDe="Cán sự lớp" ds={canSu} loc={laCanSu} />
      <section className="the p-0">
        <div className="px-4 pt-3 font-bold">Nhiệm vụ ({nvDs.length})</div>
        <ul className="divide-y divide-slate-100">
          {nvDs.map((n) => (
            <li key={n.id} className={`flex items-start justify-between gap-3 px-4 py-2 text-sm ${n.hetHan ? "opacity-60" : ""}`}>
              <div className="min-w-0">
                <div><span className="font-semibold">{n.hoTen}</span>
                  <span className="text-slate-500"> · {n.loaiNguoi === "GV" ? "Giáo viên" : `Học sinh lớp ${n.tenLop}`}</span></div>
                <div className="mt-0.5">
                  <span className="huy-hieu bg-blue-50 text-doan">{n.ten}</span>
                  {(n.tuNgay || n.denNgay) && <span className="ml-2 text-slate-500">{n.tuNgay ? ngayVN(n.tuNgay) : "…"} – {n.denNgay ? ngayVN(n.denNgay) : "…"}</span>}
                  {n.hetHan && <span className="ml-2 text-amber-700">(ngoài thời hạn)</span>}
                </div>
                {(n.tenDangNhap || n.ghiChu) && (
                  <div className="mt-0.5 text-xs text-slate-500">{[n.tenDangNhap && `Tài khoản: ${n.tenDangNhap}`, n.ghiChu].filter(Boolean).join(" · ")}</div>
                )}
              </div>
              {sua && (n.loai !== "QUAN_TRI_TRUONG" || laQtt) && (
                <FormHanhDong action={hdBoNhiemVu} className="inline" xacNhan={`Bỏ nhiệm vụ "${n.ten}" của ${n.hoTen}? Tài khoản vẫn giữ.`}>
                  <input type="hidden" name="id" value={n.id} />
                  <button type="submit" className="text-slate-400 hover:text-red-600" aria-label="Bỏ nhiệm vụ">✕</button>
                </FormHanhDong>
              )}
            </li>
          ))}
          {nvDs.length === 0 && <li className="px-4 py-4 text-slate-400">Chưa giao nhiệm vụ nào.</li>}
        </ul>
      </section>
    </div>
  );
}
