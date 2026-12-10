// Kiểm tra số liệu còn thiếu trước khi tạo / gửi báo cáo: lớp chưa có điểm tuần, lớp chưa có báo cáo cờ đỏ đã gửi.
// Chỉ xét các tuần đã bắt đầu (từ ngày ≤ hôm nay). Lớp nhập điểm tổng kết trực tiếp không cần báo cáo cờ đỏ.
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { batBuocVaiTro, nguCanh } from "@/lib/services/phan-quyen";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { tuanTrongKy, type LoaiXepHang } from "@/lib/services/xep-hang";
import { homNayVN } from "@/lib/dinh-dang";

export type ThieuTuan = { tuanId: string; tenTuan: string; chuaCoDiem: string[]; chuaCoBaoCao: string[] };

export async function kiemTraThieu(p: PhienTruong, loai: LoaiXepHang, id?: string | null): Promise<ThieuTuan[]> {
  batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG");
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  const nh = p.namHoc;
  return giaoDich(nguCanh(p), async (c) => {
    const { tuanIds } = await tuanTrongKy(c, nh, loai, id);
    const r = await c.query(
      `SELECT t.id AS tuan_id, t.ten AS ten_tuan, t.so_tuan, l.ten AS ten_lop,
              d.id IS NOT NULL AS co_diem, coalesce(d.nhap_truc_tiep, false) AS truc_tiep,
              EXISTS (SELECT 1 FROM bao_cao_co_do b WHERE b.tuan_id = t.id AND b.lop_id = l.id AND b.gui_luc IS NOT NULL) AS co_bao_cao
         FROM tuan t
         JOIN lop l ON l.nam_hoc_id = t.nam_hoc_id AND l.dang_dung
         LEFT JOIN diem_tuan d ON d.tuan_id = t.id AND d.lop_id = l.id AND d.huy_luc IS NULL
        WHERE t.id = ANY($1::bigint[]) AND t.tu_ngay <= $2::date
        ORDER BY t.so_tuan, l.khoi NULLS LAST, length(l.ten), l.ten`, [tuanIds, homNayVN()]);
    const theoTuan = new Map<string, ThieuTuan>();
    for (const x of r.rows) {
      const k = String(x.tuan_id);
      if (!theoTuan.has(k)) theoTuan.set(k, { tuanId: k, tenTuan: x.ten_tuan, chuaCoDiem: [], chuaCoBaoCao: [] });
      const t = theoTuan.get(k)!;
      if (!x.co_diem) t.chuaCoDiem.push(x.ten_lop);
      if (!x.co_bao_cao && !x.truc_tiep) t.chuaCoBaoCao.push(x.ten_lop);
    }
    return [...theoTuan.values()].filter((t) => t.chuaCoDiem.length || t.chuaCoBaoCao.length);
  });
}

/** Câu hỏi xác nhận (hộp thoại) liệt kê lớp còn thiếu; trả về undefined nếu đủ số liệu. */
export function cauHoiThieu(ds: ThieuTuan[], viec: string): string | undefined {
  if (!ds.length) return undefined;
  const ds6 = (a: string[]) => (a.length > 12 ? `${a.slice(0, 12).join(", ")}… (+${a.length - 12})` : a.join(", "));
  const dong: string[] = [];
  for (const t of ds.slice(0, 8)) {
    dong.push(`${t.tenTuan}:`);
    if (t.chuaCoDiem.length) dong.push(`  • ${t.chuaCoDiem.length} lớp chưa có điểm: ${ds6(t.chuaCoDiem)}`);
    if (t.chuaCoBaoCao.length) dong.push(`  • ${t.chuaCoBaoCao.length} lớp chưa có báo cáo cờ đỏ: ${ds6(t.chuaCoBaoCao)}`);
  }
  if (ds.length > 8) dong.push(`… và ${ds.length - 8} tuần khác còn thiếu.`);
  return `⚠ SỐ LIỆU CHƯA ĐỦ\n\n${dong.join("\n")}\n\nBáo cáo sẽ thiếu số liệu của các lớp trên. Bạn vẫn muốn ${viec}?`;
}
