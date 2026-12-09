// Tiến độ công việc của cờ đỏ trong tuần (cho quản trị theo dõi, nhắc nhở).
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { batBuocVaiTro, nguCanh } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { guiRieng } from "@/lib/services/tin-nhan";
import { danhSachPhanCong } from "@/lib/services/cham-diem";

export type DongTienDo = {
  lopChamId: string; tenLopCham: string; lopBiChamId: string; tenLopBiCham: string;
  coDo: { id: string | null; hoTen: string }[];
  soGhiNhan: number; ngayCoGhi: string[]; daNhapDiem: boolean; daGuiBaoCao: boolean; nhapTrucTiep: boolean; diem: string | null; lanCuoi: string | null;
};

/** Quản trị/BGH thấy mọi phân công; tài khoản chỉ là cờ đỏ thấy phân công của lớp mình (danhSachPhanCong đã lọc). */
export async function tienDoCoDo(p: PhienTruong, tuanId: string): Promise<DongTienDo[]> {
  batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "CO_DO");
  kiemTra(ID, tuanId);
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  const pc = await danhSachPhanCong(p, tuanId); // tự phân công nếu tuần chưa có
  const nhId = p.namHoc.id;
  return giaoDich(nguCanh(p), async (c) => {
    const cd = (await c.query(`SELECT lop_id, nguoi_dung_id, ho_ten FROM co_do WHERE nam_hoc_id = $1 AND dang_dung ORDER BY ho_ten`, [nhId])).rows;
    const gn = (await c.query(
      `SELECT lop_id, count(*)::int AS so, array_agg(DISTINCT ngay::text) AS ngay, max(ghi_luc) AS cuoi
         FROM ghi_nhan WHERE tuan_id = $1 AND huy_luc IS NULL GROUP BY lop_id`, [tuanId])).rows;
    const dt = (await c.query(
      `SELECT lop_id, tinh_trang, diem::text, nhap_truc_tiep, coalesce(sua_luc, nhap_luc) AS luc FROM diem_tuan WHERE tuan_id = $1 AND huy_luc IS NULL`, [tuanId])).rows;
    const bcg = (await c.query(`SELECT lop_id FROM bao_cao_co_do WHERE tuan_id = $1 AND gui_luc IS NOT NULL`, [tuanId])).rows.map((r) => String(r.lop_id));
    return pc.map((x) => {
      const g = gn.find((r) => String(r.lop_id) === x.lopBiChamId);
      const d = dt.find((r) => String(r.lop_id) === x.lopBiChamId);
      const cuoi = [g?.cuoi, d?.luc].filter(Boolean).map((t) => new Date(t).getTime());
      return {
        lopChamId: x.lopChamId, tenLopCham: x.tenLopCham, lopBiChamId: x.lopBiChamId, tenLopBiCham: x.tenLopBiCham,
        coDo: cd.filter((r) => String(r.lop_id) === x.lopChamId).map((r) => ({ id: r.nguoi_dung_id ? String(r.nguoi_dung_id) : null, hoTen: r.ho_ten })),
        soGhiNhan: g?.so ?? 0, ngayCoGhi: (g?.ngay ?? []).sort(), daNhapDiem: !!d, daGuiBaoCao: bcg.includes(x.lopBiChamId), nhapTrucTiep: !!d?.nhap_truc_tiep, diem: d?.tinh_trang === "CO_DIEM" ? d.diem : null,
        lanCuoi: cuoi.length ? new Date(Math.max(...cuoi)).toISOString() : null,
      };
    });
  });
}

export type NhomTienDo = "CHUA_CO_THANH_VIEN" | "CHUA_CHAM" | "DANG_CHAM" | "XONG";
/** Xếp một phân công vào nhóm trạng thái để hiển thị gộp. */
export function nhomTienDo(x: DongTienDo): NhomTienDo {
  if (x.daGuiBaoCao || x.nhapTrucTiep) return "XONG"; // điểm tổng kết nhập trực tiếp: không tính là cờ đỏ còn thiếu
  if (!x.coDo.length && !x.soGhiNhan && !x.daNhapDiem) return "CHUA_CO_THANH_VIEN";
  return x.soGhiNhan || x.daNhapDiem ? "DANG_CHAM" : "CHUA_CHAM";
}

/** Gửi tin nhắn riêng nhắc các cờ đỏ (có tài khoản) của một hoặc nhiều lớp. Trả về số người được nhắc. */
export async function nhacCoDo(p: PhienTruong, v: { tuanId: string; lopChamId?: string; lopChamIds?: string[]; noiDung: string }): Promise<number> {
  batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH");
  const lop = new Set([...(v.lopChamIds ?? []), ...(v.lopChamId ? [v.lopChamId] : [])]);
  const ds = (await tienDoCoDo(p, v.tuanId)).filter((x) => lop.has(x.lopChamId));
  if (!ds.length) throw new LoiNghiepVu("Không có phân công nào trong tuần cho các lớp đã chọn.");
  const nguoi = [...new Set(ds.flatMap((x) => x.coDo.map((c) => c.id)).filter((x): x is string => !!x))];
  if (!nguoi.length) throw new LoiNghiepVu("Cờ đỏ của các lớp này chưa có tài khoản để nhắc.");
  for (const id of nguoi) await guiRieng(p, id, v.noiDung);
  return nguoi.length;
}
