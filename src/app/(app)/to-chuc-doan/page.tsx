import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { type ThanhVienDoan, CHI_HOC_SINH, CHUC_VU, NHAN_CHUC_VU, SUA_TCD, danhSachToChucDoan } from "@/lib/services/to-chuc-doan";
import { danhSachGiaoVien } from "@/lib/services/giao-vien";
import { danhSachLop } from "@/lib/services/nam-hoc";
import { tenHocSinhTheoLop } from "@/lib/services/hoc-sinh";
import { KhungChucVu } from "@/components/form-chuc-vu";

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
  if (!coVaiTro(p, ...SUA_TCD, "BGH", "GVCN")) return <p className="the text-sm">Bạn không có quyền xem tổ chức Đoàn.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const sua = coVaiTro(p, ...SUA_TCD);
  const [ds, gv, lop, hs] = await Promise.all([
    danhSachToChucDoan(p),
    sua ? danhSachGiaoVien(p, true) : [],
    sua ? danhSachLop(p, true) : [],
    sua ? tenHocSinhTheoLop(p) : [],
  ]);
  const daCo = Object.fromEntries(ds.map((t) => [`${t.loai}:${t.nguoiId}`, t.chucVu]));
  const chucVu = CHUC_VU.map((ma) => ({ ma, nhan: NHAN_CHUC_VU[ma], chiHs: CHI_HOC_SINH.includes(ma) }));
  const doan = ds.filter((t) => t.chucVu.some((c) => !CHI_HOC_SINH.includes(c)));
  const canSu = ds.filter((t) => t.chucVu.some((c) => CHI_HOC_SINH.includes(c)));
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">Tổ chức Đoàn</h1>
      {sua && (
        <section className="khoi-tao the">
          <h2 className="mb-3 font-bold">Gán chức vụ</h2>
          <KhungChucVu chucVu={chucVu} giaoVien={gv} lop={lop} hocSinh={hs} daCo={daCo} />
        </section>
      )}
      <Bang tieuDe="Ban chấp hành, bí thư chi đoàn" ds={doan} loc={(c) => !laCanSu(c)} />
      <Bang tieuDe="Cán sự lớp" ds={canSu} loc={laCanSu} />
    </div>
  );
}
