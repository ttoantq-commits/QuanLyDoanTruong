// Báo cáo tuần của cờ đỏ: mỗi lớp bị chấm một báo cáo (điểm tuần, ưu/hạn chế, các ghi nhận theo ngày, học sinh).
// Cờ đỏ bấm "Gửi" → Đoàn trường (quản trị, BGH) và GVCN lớp bị chấm mới đọc được. Trước khi gửi chỉ cờ đỏ lớp chấm thấy.
import { giaoDich } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { danhSachPhanCong } from "@/lib/services/cham-diem";

export type GhiNhanBc = { ngay: string; hoTen: string; noiDung: string; diem: number; ghiChu: string | null; phan: "NEN_NEP" | "HOC_TAP"; caLop: boolean };
export type BaoCaoLopCoDo = {
  lopId: string; tenLop: string; lopChamId: string; tenLopCham: string; nguoiCham: string[];
  tinhTrang: string | null; diem: string | null; uuDiem: string | null; hanChe: string | null; lyDoKhongCham: string | null;
  ghiNhan: GhiNhanBc[]; daGui: string | null; nguoiGui: string | null; guiDuoc: boolean;
};

const QT = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"] as const;

export async function baoCaoCoDo(p: PhienTruong, tuanId: string): Promise<{ tuan: { id: string; ten: string; tuNgay: string; denNgay: string }; diemGoc: number; gocNenNep: number; gocHocTap: number; ds: BaoCaoLopCoDo[] }> {
  batBuocVaiTro(p, ...QT, "CO_DO", "GVCN");
  kiemTra(ID, tuanId);
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  const nh = p.namHoc;
  const xemHet = coVaiTro(p, ...QT);
  const laCoDo = coVaiTro(p, "CO_DO");
  const lopGvcn = p.vaiTro.filter((v) => v.vaiTro === "GVCN" && v.lopId).map((v) => v.lopId!);
  // Cờ đỏ: các lớp mình được phân công chấm (danhSachPhanCong đã lọc theo lớp của cờ đỏ, và tự phân công nếu tuần chưa có)
  const pcCoDo = laCoDo || xemHet ? await danhSachPhanCong(p, tuanId) : [];
  const lopCuaCoDo = laCoDo && !xemHet ? new Set(pcCoDo.map((x) => x.lopBiChamId)) : new Set<string>();
  return giaoDich(nguCanh(p), async (c) => {
    const t = (await c.query(`SELECT id, ten, tu_ngay, den_ngay FROM tuan WHERE id = $1 AND nam_hoc_id = $2 AND NOT da_huy`, [tuanId, nh.id])).rows[0];
    if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
    const pc = (await c.query(
      `SELECT pc.lop_bi_cham_id, b.ten AS ten_bi, pc.lop_cham_id, a.ten AS ten_cham
         FROM phan_cong pc JOIN lop a ON a.id = pc.lop_cham_id JOIN lop b ON b.id = pc.lop_bi_cham_id
        WHERE pc.tuan_id = $1 AND pc.thu_hoi_luc IS NULL ORDER BY b.khoi NULLS LAST, length(b.ten), b.ten`, [tuanId])).rows;
    const gui = (await c.query(
      `SELECT g.lop_id, g.gui_luc, n.ho_ten FROM bao_cao_co_do g JOIN nguoi_dung n ON n.id = g.nguoi_gui_id WHERE g.tuan_id = $1`, [tuanId])).rows;
    const thay = pc.filter((x) => {
      const lop = String(x.lop_bi_cham_id);
      if (xemHet || lopCuaCoDo.has(lop)) return true;
      return lopGvcn.includes(lop);
    });
    const g0 = (await c.query(`SELECT diem_goc, diem_goc_nn, diem_goc_ht FROM nam_hoc WHERE id = $1`, [nh.id])).rows[0];
    const diemGoc = Number(g0?.diem_goc ?? 0), gocNenNep = Number(g0?.diem_goc_nn ?? 0), gocHocTap = Number(g0?.diem_goc_ht ?? 0);
    if (!thay.length) return { tuan: { id: String(t.id), ten: t.ten, tuNgay: t.tu_ngay, denNgay: t.den_ngay }, diemGoc, gocNenNep, gocHocTap, ds: [] };
    const ids = thay.map((x) => String(x.lop_bi_cham_id));
    const dt = (await c.query(
      `SELECT lop_id, tinh_trang, diem::text, uu_diem, han_che, ly_do_khong_cham FROM diem_tuan
        WHERE tuan_id = $1 AND huy_luc IS NULL AND lop_id = ANY($2::bigint[])`, [tuanId, ids])).rows;
    const gn = (await c.query(
      `SELECT g.lop_id, g.ngay::text, coalesce(g.ten_hs_chup, 'Cả lớp') AS ho_ten, g.ten_chup, g.diem_chup::float AS diem, g.ghi_chu,
              coalesce(tc.phan, 'NEN_NEP') AS phan, g.hoc_sinh_id IS NULL AS ca_lop
         FROM ghi_nhan g LEFT JOIN tieu_chi tc ON tc.id = g.tieu_chi_id WHERE g.tuan_id = $1 AND g.huy_luc IS NULL AND g.lop_id = ANY($2::bigint[]) ORDER BY g.ngay, g.id`, [tuanId, ids])).rows;
    const cd = (await c.query(`SELECT lop_id, ho_ten FROM co_do WHERE nam_hoc_id = $1 AND dang_dung ORDER BY ho_ten`, [nh.id])).rows;
    // Chỉ cờ đỏ lớp chấm thấy bản chưa gửi; Đoàn trường, BGH, GVCN chỉ đọc được sau khi cờ đỏ bấm Gửi.
    const daGuiLop = (lop: string) => gui.some((g) => String(g.lop_id) === lop && g.gui_luc);
    const hien = thay.filter((x) => { const lop = String(x.lop_bi_cham_id); return lopCuaCoDo.has(lop) || daGuiLop(lop); });
    return {
      tuan: { id: String(t.id), ten: t.ten, tuNgay: t.tu_ngay, denNgay: t.den_ngay }, diemGoc, gocNenNep, gocHocTap,
      ds: hien.map((x) => {
        const lop = String(x.lop_bi_cham_id);
        const d = dt.find((r) => String(r.lop_id) === lop);
        const g = gui.find((r) => String(r.lop_id) === lop && r.gui_luc);
        return {
          lopId: lop, tenLop: x.ten_bi, lopChamId: String(x.lop_cham_id), tenLopCham: x.ten_cham,
          nguoiCham: cd.filter((r) => String(r.lop_id) === String(x.lop_cham_id)).map((r) => r.ho_ten),
          tinhTrang: d?.tinh_trang ?? null, diem: d?.diem ?? null, uuDiem: d?.uu_diem ?? null, hanChe: d?.han_che ?? null, lyDoKhongCham: d?.ly_do_khong_cham ?? null,
          ghiNhan: gn.filter((r) => String(r.lop_id) === lop).map((r) => ({ ngay: r.ngay, hoTen: r.ho_ten, noiDung: r.ten_chup, diem: r.diem, ghiChu: r.ghi_chu, phan: r.phan, caLop: r.ca_lop })),
          daGui: g ? new Date(g.gui_luc).toISOString() : null, nguoiGui: g?.ho_ten ?? null,
          guiDuoc: coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG") || lopCuaCoDo.has(lop),
        };
      }),
    };
  });
}

/** Cờ đỏ (của lớp chấm) hoặc quản trị gửi / thu hồi báo cáo tuần của một lớp bị chấm. */
export async function guiBaoCaoCoDo(p: PhienTruong, v: { tuanId: string; lopId: string; gui: boolean }, ip?: string | null) {
  const vt = batBuocVaiTro(p, "CO_DO", "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG");
  kiemTra(ID, v.tuanId); kiemTra(ID, v.lopId);
  const bc = (await baoCaoCoDo(p, v.tuanId)).ds.find((x) => x.lopId === v.lopId);
  if (!bc) throw new LoiNghiepVu("Lớp này không có trong phân công của bạn tuần này.");
  if (!bc.guiDuoc) throw new KhongCoQuyen("Chỉ cờ đỏ chấm lớp này mới gửi được báo cáo.");
  if (v.gui && !bc.tinhTrang && !bc.ghiNhan.length) throw new LoiNghiepVu("Chưa có ghi nhận hay điểm tuần nào để báo cáo.");
  const nh = p.namHoc!;
  await giaoDich(nguCanh(p), async (c) => {
    await c.query(
      `INSERT INTO bao_cao_co_do (truong_id, nam_hoc_id, tuan_id, lop_id, gui_luc, nguoi_gui_id) VALUES ($1,$2,$3,$4, CASE WHEN $6 THEN now() END, $5)
       ON CONFLICT (tuan_id, lop_id) DO UPDATE SET gui_luc = EXCLUDED.gui_luc, nguoi_gui_id = EXCLUDED.nguoi_gui_id`,
      [p.truong.id, nh.id, v.tuanId, v.lopId, p.nguoiDung.id, v.gui]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "bao_cao_co_do", banGhiId: v.lopId, hanhDong: "SUA", moi: { tuanId: v.tuanId, gui: v.gui } });
  });
}
