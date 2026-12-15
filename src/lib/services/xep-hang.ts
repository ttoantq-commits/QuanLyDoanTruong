// Xếp hạng theo tuần, đợt thi đua, học kỳ, năm học.
// Điểm của một khoảng (đợt/HK/năm) = TỔNG điểm các tuần lớp có điểm; xếp hạng dense rank (1, 2, 2, 3).
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { nguCanh } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { xepHang } from "@/lib/services/bao-cao";
import { hocKyMacDinh } from "@/lib/services/nam-hoc";
import { SO_TUAN_HK1 } from "@/lib/services/cham-diem";

export type LoaiXepHang = "TUAN" | "DOT" | "THANG" | "HK1" | "HK2" | "NAM";
/** Mã tháng "2026-11" → "Tháng 11/2026". Tuần thuộc tháng theo ngày Thứ 2 của tuần. */
export const tenThang = (m: string) => `Tháng ${Number(m.slice(5, 7))}/${m.slice(0, 4)}`;
export const MA_THANG = /^\d{4}-(0[1-9]|1[0-2])$/;
export type DongXepHang = { lopId: string; tenLop: string; soTuan: number; tong: string | null; diem: string | null; hang: number | null };
export type KetQuaXepHang = { tieuDe: string; soTuanTrongKhoang: number; dong: DongXepHang[] };

/** Các tuần (chưa hủy) thuộc một kỳ: tuần, đợt thi đua, học kỳ 1/2, năm học. */
export async function tuanTrongKy(c: PoolClient, nh: { id: string; ten: string }, loai: LoaiXepHang, id?: string | null): Promise<{ tuanIds: string[]; tieuDe: string }> {
    let tuanIds: string[] = [];
    let tieuDe = "";
    if (loai === "TUAN") {
      const t = (await c.query(`SELECT id, ten FROM tuan WHERE id = $1 AND nam_hoc_id = $2 AND NOT da_huy`, [kiemTra(ID, id ?? ""), nh.id])).rows[0];
      if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
      tuanIds = [String(t.id)]; tieuDe = t.ten;
    } else if (loai === "DOT") {
      const d = (await c.query(`SELECT id, ten FROM dot_thi_dua WHERE id = $1 AND nam_hoc_id = $2 AND NOT da_huy`, [kiemTra(ID, id ?? ""), nh.id])).rows[0];
      if (!d) throw new LoiNghiepVu("Không tìm thấy đợt thi đua.");
      tuanIds = (await c.query(`SELECT dt.tuan_id FROM dot_tuan dt JOIN tuan t ON t.id = dt.tuan_id WHERE dt.dot_id = $1 AND NOT t.da_huy`, [d.id])).rows.map((x) => String(x.tuan_id));
      tieuDe = d.ten;
    } else if (loai === "THANG") {
      const m = id ?? "";
      if (!MA_THANG.test(m)) throw new LoiNghiepVu("Tháng không hợp lệ.");
      tuanIds = (await c.query(`SELECT id FROM tuan WHERE nam_hoc_id = $1 AND NOT da_huy AND to_char(tu_ngay, 'YYYY-MM') = $2`, [nh.id, m])).rows.map((x) => String(x.id));
      tieuDe = tenThang(m);
    } else {
      const n = (await c.query(`SELECT tu_ngay, den_ngay, hk1_tu, hk1_den, hk2_tu, hk2_den FROM nam_hoc WHERE id = $1`, [nh.id])).rows[0];
      const hk = n.hk1_tu ? { hk1Tu: n.hk1_tu, hk1Den: n.hk1_den, hk2Tu: n.hk2_tu, hk2Den: n.hk2_den } : hocKyMacDinh(n.tu_ngay, n.den_ngay);
      const dk = loai === "NAM" ? "" : hk
        ? (loai === "HK1" ? `AND tu_ngay BETWEEN '${hk.hk1Tu}' AND '${hk.hk1Den}'` : `AND tu_ngay BETWEEN '${hk.hk2Tu}' AND '${hk.hk2Den}'`)
        : (loai === "HK1" ? `AND so_tuan <= ${SO_TUAN_HK1}` : `AND so_tuan > ${SO_TUAN_HK1}`);
      tuanIds = (await c.query(`SELECT id FROM tuan WHERE nam_hoc_id = $1 AND NOT da_huy ${dk}`, [nh.id])).rows.map((x) => String(x.id));
      tieuDe = loai === "NAM" ? `Năm học ${nh.ten}` : loai === "HK1" ? "Học kỳ 1" : "Học kỳ 2";
    }
    return { tuanIds, tieuDe };
}

export async function xepHangTheo(p: PhienTruong, loai: LoaiXepHang, id?: string | null): Promise<KetQuaXepHang> {
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  if (p.nguoiDung.phaiDoiMk) throw new LoiNghiepVu("Bạn cần đổi mật khẩu trước khi sử dụng.");
  const nh = p.namHoc;
  return giaoDich(nguCanh(p), async (c) => {
    const { tuanIds, tieuDe } = await tuanTrongKy(c, nh, loai, id);
    const r = await c.query(
      `SELECT l.id, l.ten, count(d.id)::int AS so_tuan, sum(d.diem)::text AS tong, round(avg(d.diem), 2)::text AS tb
         FROM lop l
         LEFT JOIN diem_tuan d ON d.lop_id = l.id AND d.huy_luc IS NULL AND d.tinh_trang = 'CO_DIEM' AND d.tuan_id = ANY($2::bigint[])
        WHERE l.nam_hoc_id = $1 AND l.dang_dung
        GROUP BY l.id ORDER BY l.khoi NULLS LAST, length(l.ten), l.ten`, [nh.id, tuanIds]);
    // Quy định trường: xếp hạng kỳ theo TỔNG điểm các tuần có điểm (không dùng trung bình).
    const hang = xepHang(r.rows.map((x) => (x.tong === null ? null : Number(x.tong))));
    return {
      tieuDe, soTuanTrongKhoang: tuanIds.length,
      dong: r.rows.map((x, i) => ({ lopId: String(x.id), tenLop: x.ten, soTuan: x.so_tuan, tong: x.tong, diem: x.tong, hang: hang[i] })),
    };
  });
}
