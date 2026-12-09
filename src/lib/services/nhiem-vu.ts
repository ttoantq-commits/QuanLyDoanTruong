// Giao nhiệm vụ: quản trị giao cho nhóm (mọi người / cờ đỏ / GVCN / BGH) hoặc một người; người nhận bấm "Đã xong".
import { z } from "zod";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { TEN_VAI_TRO, type VaiTro } from "@/lib/vai-tro";

export const GIAO_NV: VaiTro[] = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"];
export type DoiTuong = "TAT_CA" | "CO_DO" | "GVCN" | "BGH" | "NGUOI";
export const TEN_DOI_TUONG: Record<DoiTuong, string> = { TAT_CA: "Mọi người", CO_DO: "Tất cả cờ đỏ", GVCN: "Tất cả GVCN", BGH: "Ban giám hiệu", NGUOI: "Một người" };

export type NhiemVu = {
  id: string; noiDung: string; doiTuong: DoiTuong; nguoiNhan: string | null; han: string | null;
  nguoiGiao: string; giaoLuc: string; daXong: boolean; soXong: number; soNguoi: number; chuaXong: string[];
};

const MOI = z.object({
  noiDung: z.string().trim().min(1, "Chưa nhập nội dung nhiệm vụ.").max(4000, "Nội dung quá dài."),
  doiTuong: z.enum(["TAT_CA", "CO_DO", "GVCN", "BGH", "NGUOI"], { message: "Chọn người nhận." }),
  nguoiNhanId: z.string().optional(),
  han: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

// Điều kiện SQL: người dùng u thuộc đối tượng của nhiệm vụ n (không tính người giao).
const THUOC = `u.kich_hoat AND u.id <> n.nguoi_giao_id AND (
  (n.doi_tuong = 'NGUOI' AND u.id = n.nguoi_nhan_id) OR n.doi_tuong = 'TAT_CA' OR
  EXISTS (SELECT 1 FROM vai_tro_nguoi_dung v WHERE v.nguoi_dung_id = u.id AND v.thu_hoi_luc IS NULL AND v.vai_tro = n.doi_tuong))`;

export async function giaoNhiemVu(p: PhienTruong, v: z.input<typeof MOI>, ip?: string | null): Promise<string> {
  const vt = batBuocVaiTro(p, ...GIAO_NV);
  const d = kiemTra(MOI, v);
  if (d.doiTuong === "NGUOI") kiemTra(ID, d.nguoiNhanId ?? "");
  return giaoDich(nguCanh(p), async (c) => {
    if (d.doiTuong === "NGUOI" && !(await c.query(`SELECT 1 FROM nguoi_dung WHERE id = $1 AND kich_hoat`, [d.nguoiNhanId])).rowCount)
      throw new LoiNghiepVu("Không tìm thấy người nhận.");
    const r = await c.query(
      `INSERT INTO nhiem_vu (truong_id, noi_dung, doi_tuong, nguoi_nhan_id, han, nguoi_giao_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [p.truong.id, d.noiDung, d.doiTuong, d.doiTuong === "NGUOI" ? d.nguoiNhanId : null, d.han || null, p.nguoiDung.id]);
    const id = String(r.rows[0].id);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nhiem_vu", banGhiId: id, hanhDong: "THEM", moi: { doiTuong: d.doiTuong, noiDung: d.noiDung } });
    return id;
  });
}

export async function huyNhiemVu(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...GIAO_NV);
  kiemTra(ID, id);
  await giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(`UPDATE nhiem_vu SET huy_luc = now() WHERE id = $1 AND huy_luc IS NULL`, [id]);
    if (!r.rowCount) throw new LoiNghiepVu("Không tìm thấy nhiệm vụ.");
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nhiem_vu", banGhiId: id, hanhDong: "HUY" });
  });
}

/** Người nhận đánh dấu đã xong / chưa xong. */
export async function danhDauXong(p: PhienTruong, id: string, xong: boolean) {
  kiemTra(ID, id);
  await giaoDich(nguCanh(p), async (c) => {
    const ok = (await c.query(
      `SELECT 1 FROM nhiem_vu n JOIN nguoi_dung u ON u.id = $2 WHERE n.id = $1 AND n.huy_luc IS NULL AND ${THUOC}`, [id, p.nguoiDung.id])).rowCount;
    if (!ok) throw new LoiNghiepVu("Nhiệm vụ này không giao cho bạn.");
    if (xong) await c.query(`INSERT INTO nhiem_vu_xong (truong_id, nhiem_vu_id, nguoi_dung_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [p.truong.id, id, p.nguoiDung.id]);
    else await c.query(`DELETE FROM nhiem_vu_xong WHERE nhiem_vu_id = $1 AND nguoi_dung_id = $2`, [id, p.nguoiDung.id]);
  });
}

/** Nhiệm vụ của tôi (được giao cho tôi, chưa hủy; ẩn việc đã xong quá 7 ngày). */
export async function nhiemVuCuaToi(p: PhienTruong): Promise<NhiemVu[]> {
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT n.id, n.noi_dung, n.doi_tuong, n.han::text, g.ho_ten AS nguoi_giao, n.giao_luc, x.xong_luc
         FROM nhiem_vu n JOIN nguoi_dung u ON u.id = $1 JOIN nguoi_dung g ON g.id = n.nguoi_giao_id
         LEFT JOIN nhiem_vu_xong x ON x.nhiem_vu_id = n.id AND x.nguoi_dung_id = $1
        WHERE n.huy_luc IS NULL AND ${THUOC} AND (x.xong_luc IS NULL OR x.xong_luc > now() - interval '7 days')
        ORDER BY (x.xong_luc IS NOT NULL), n.han NULLS LAST, n.giao_luc DESC LIMIT 50`, [p.nguoiDung.id]);
    return r.rows.map((x) => ({
      id: String(x.id), noiDung: x.noi_dung, doiTuong: x.doi_tuong, nguoiNhan: null, han: x.han, nguoiGiao: x.nguoi_giao,
      giaoLuc: new Date(x.giao_luc).toISOString(), daXong: !!x.xong_luc, soXong: 0, soNguoi: 0, chuaXong: [],
    }));
  });
}

/** Danh sách nhiệm vụ đã giao (quản trị), kèm tiến độ hoàn thành. */
export async function nhiemVuDaGiao(p: PhienTruong): Promise<NhiemVu[]> {
  batBuocVaiTro(p, ...GIAO_NV, "BGH");
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT n.id, n.noi_dung, n.doi_tuong, nn.ho_ten AS nguoi_nhan, n.han::text, g.ho_ten AS nguoi_giao, n.giao_luc,
              (SELECT count(*)::int FROM nguoi_dung u WHERE ${THUOC}) AS so_nguoi,
              (SELECT count(*)::int FROM nhiem_vu_xong x JOIN nguoi_dung u ON u.id = x.nguoi_dung_id WHERE x.nhiem_vu_id = n.id AND ${THUOC}) AS so_xong,
              (SELECT array_agg(u.ho_ten ORDER BY u.ho_ten) FROM nguoi_dung u WHERE ${THUOC}
                 AND NOT EXISTS (SELECT 1 FROM nhiem_vu_xong x WHERE x.nhiem_vu_id = n.id AND x.nguoi_dung_id = u.id)) AS chua_xong
         FROM nhiem_vu n JOIN nguoi_dung g ON g.id = n.nguoi_giao_id LEFT JOIN nguoi_dung nn ON nn.id = n.nguoi_nhan_id
        WHERE n.huy_luc IS NULL AND n.giao_luc > now() - interval '60 days'
        ORDER BY n.giao_luc DESC LIMIT 50`);
    return r.rows.map((x) => ({
      id: String(x.id), noiDung: x.noi_dung, doiTuong: x.doi_tuong, nguoiNhan: x.nguoi_nhan, han: x.han, nguoiGiao: x.nguoi_giao,
      giaoLuc: new Date(x.giao_luc).toISOString(), daXong: false, soXong: x.so_xong, soNguoi: x.so_nguoi, chuaXong: x.chua_xong ?? [],
    }));
  });
}

/** Người có thể nhận nhiệm vụ (cho ô chọn "Một người"). */
export async function nguoiNhanCoThe(p: PhienTruong): Promise<{ id: string; ten: string }[]> {
  batBuocVaiTro(p, ...GIAO_NV);
  return giaoDich(nguCanh(p), async (c) => (await c.query(
    `SELECT u.id, u.ho_ten, string_agg(DISTINCT v.vai_tro, ',') AS vt FROM nguoi_dung u
       LEFT JOIN vai_tro_nguoi_dung v ON v.nguoi_dung_id = u.id AND v.thu_hoi_luc IS NULL
      WHERE u.kich_hoat AND u.id <> $1 GROUP BY u.id ORDER BY u.ho_ten`, [p.nguoiDung.id])).rows.map((x) => ({
    id: String(x.id), ten: `${x.ho_ten}${x.vt ? ` (${String(x.vt).split(",").map((v) => TEN_VAI_TRO[v as VaiTro] ?? v).join(", ")})` : ""}`,
  })));
}

export const laGiaoDuoc = (p: PhienTruong) => coVaiTro(p, ...GIAO_NV);
