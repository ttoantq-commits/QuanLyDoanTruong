// Chốt / mở chốt kết quả thi đua tuần (G0_FINAL: lock/unlock).
// - Chốt: Phụ trách thi đua, Đoàn trường hoặc Quản trị trường. Mọi lớp đang hoạt động phải có điểm hoặc "Không chấm".
//   Lưu một phiên bản kết quả (điểm + thứ hạng dense) rồi đặt tuần = DA_CHOT; CSDL từ chối mọi thay đổi điểm/ghi nhận sau đó.
// - Mở chốt: quản trị (PT, ĐT, QTT) mở ngay, bắt buộc lý do ≥ 5 ký tự, ghi nhật ký (yêu cầu người dùng 10/12/2026:
//   không cần người thứ hai xác nhận). Phiên bản cũ được giữ (đánh dấu bị thay thế), chốt lại tạo phiên bản mới.
import { z } from "zod";
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";

type VaiTroChot = "PHU_TRACH" | "DOAN_TRUONG" | "QUAN_TRI_TRUONG";
const VT_CHOT: VaiTroChot[] = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"];
const LY_DO_MO = z.string().trim().min(5, "Lý do mở chốt cần ít nhất 5 ký tự.").max(500, "Lý do quá dài.");

function vaiTroChotCua(p: PhienTruong): VaiTroChot[] {
  return VT_CHOT.filter((v) => coVaiTro(p, v));
}
function batBuocChot(p: PhienTruong): VaiTroChot {
  if (p.nguoiDung.phaiDoiMk) throw new KhongCoQuyen("Bạn cần đổi mật khẩu trước khi sử dụng.");
  const vt = vaiTroChotCua(p);
  if (!vt.length) throw new KhongCoQuyen("Chỉ Phụ trách thi đua, Đoàn trường hoặc Quản trị trường được chốt / mở chốt tuần.");
  return vt[0];
}
function namHoc(p: PhienTruong) {
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  return p.namHoc;
}
async function tuanKhoa(c: PoolClient, namHocId: string, tuanId: string) {
  const t = (await c.query(`SELECT id, ten, trang_thai FROM tuan WHERE id = $1 AND nam_hoc_id = $2 AND NOT da_huy FOR UPDATE`, [tuanId, namHocId])).rows[0];
  if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
  return t as { id: string; ten: string; trang_thai: "MO" | "DA_CHOT" };
}

/** Tuần liền trước (theo số tuần) nếu CHƯA chốt; null nếu đã chốt hoặc là tuần đầu. */
export async function tuanTruocChuaChotC(c: PoolClient, namHocId: string, tuanId: string): Promise<{ id: string; ten: string } | null> {
  const r = (await c.query(
    `SELECT t2.id, t2.ten, t2.trang_thai FROM tuan t JOIN tuan t2 ON t2.nam_hoc_id = t.nam_hoc_id AND NOT t2.da_huy AND t2.so_tuan < t.so_tuan
      WHERE t.id = $1 AND t.nam_hoc_id = $2 ORDER BY t2.so_tuan DESC LIMIT 1`, [tuanId, namHocId])).rows[0];
  return r && r.trang_thai !== "DA_CHOT" ? { id: String(r.id), ten: r.ten } : null;
}
export async function tuanTruocChuaChot(p: PhienTruong, tuanId: string) {
  kiemTra(ID, tuanId);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), (c) => tuanTruocChuaChotC(c, nh.id, tuanId));
}
export const loiTuanTruoc = (ten: string) => `Cần chốt báo cáo ${ten} trước.`;

export type TrangThaiChot = {
  trangThai: "MO" | "DA_CHOT";
  duocChot: boolean;
  phienBan: { so: number; chotLuc: string; nguoiChot: string } | null;
  lanMoGanNhat: { lyDo: string; nguoi: string; luc: string } | null;
};

export async function trangThaiChot(p: PhienTruong, tuanId: string): Promise<TrangThaiChot> {
  kiemTra(ID, tuanId);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const t = (await c.query(`SELECT trang_thai FROM tuan WHERE id = $1 AND nam_hoc_id = $2`, [tuanId, nh.id])).rows[0];
    if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
    const pb = (await c.query(
      `SELECT k.phien_ban, k.chot_luc, n.ho_ten FROM ket_qua_tuan_phien_ban k JOIN nguoi_dung n ON n.id = k.chot_boi_id
        WHERE k.tuan_id = $1 AND k.hien_hanh`, [tuanId])).rows[0];
    const mo = (await c.query(
      `SELECT m.ly_do, m.xac_nhan_luc, a.ho_ten FROM mo_chot m JOIN nguoi_dung a ON a.id = m.nguoi_de_nghi_id
        WHERE m.tuan_id = $1 AND m.loai = 'TUAN' AND m.trang_thai = 'DA_MO' ORDER BY m.xac_nhan_luc DESC LIMIT 1`, [tuanId])).rows[0];
    return {
      trangThai: t.trang_thai,
      duocChot: vaiTroChotCua(p).length > 0 && !p.nguoiDung.phaiDoiMk,
      phienBan: pb ? { so: pb.phien_ban, chotLuc: new Date(pb.chot_luc).toISOString(), nguoiChot: pb.ho_ten } : null,
      lanMoGanNhat: mo ? { lyDo: mo.ly_do, nguoi: mo.ho_ten, luc: new Date(mo.xac_nhan_luc).toISOString() } : null,
    };
  });
}

/** Chốt tuần. Trả về tên tuần và số lớp đã chốt. */
export async function chotTuan(p: PhienTruong, tuanId: string, ip?: string | null): Promise<{ ten: string; soLop: number; phienBan: number }> {
  const vt = batBuocChot(p);
  kiemTra(ID, tuanId);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const t = await tuanKhoa(c, nh.id, tuanId);
    if (t.trang_thai === "DA_CHOT") throw new LoiNghiepVu(`${t.ten} đã chốt rồi.`);
    const truoc = await tuanTruocChuaChotC(c, nh.id, tuanId);
    if (truoc) throw new LoiNghiepVu(loiTuanTruoc(truoc.ten));
    const dong = (await c.query(
      `SELECT l.id, l.ten, d.tinh_trang, d.diem::text AS diem
         FROM lop l LEFT JOIN diem_tuan d ON d.lop_id = l.id AND d.tuan_id = $2 AND d.huy_luc IS NULL
        WHERE l.nam_hoc_id = $1 AND (l.dang_dung OR d.id IS NOT NULL)
        ORDER BY l.khoi NULLS LAST, length(l.ten), l.ten`, [nh.id, tuanId])).rows;
    if (!dong.length) throw new LoiNghiepVu("Năm học chưa có lớp nào.");
    const thieu = dong.filter((d) => !d.tinh_trang).map((d) => d.ten);
    if (thieu.length) {
      throw new LoiNghiepVu(`Chưa chốt được: ${thieu.length} lớp chưa có điểm (${thieu.join(", ")}). Nhập điểm hoặc đánh dấu "Không chấm" cho các lớp này rồi chốt lại.`);
    }
    // Thứ hạng dense trên điểm (2 chữ số thập phân), lớp "Không chấm" không xếp hạng.
    const cacDiem = [...new Set(dong.filter((d) => d.tinh_trang === "CO_DIEM").map((d) => Number(d.diem)))].sort((a, b) => b - a);
    const so = Number((await c.query(`SELECT coalesce(max(phien_ban), 0) + 1 AS so FROM ket_qua_tuan_phien_ban WHERE tuan_id = $1`, [tuanId])).rows[0].so);
    const pbId = String((await c.query(
      `INSERT INTO ket_qua_tuan_phien_ban (truong_id, nam_hoc_id, tuan_id, phien_ban, chot_boi_id, chot_vai_tro)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, [p.truong.id, nh.id, tuanId, so, p.nguoiDung.id, vt])).rows[0].id);
    for (const d of dong) {
      const coDiem = d.tinh_trang === "CO_DIEM";
      await c.query(
        `INSERT INTO ket_qua_tuan (truong_id, phien_ban_id, lop_id, ten_lop_chup, tinh_trang, diem, thu_hang) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [p.truong.id, pbId, d.id, d.ten, d.tinh_trang, coDiem ? d.diem : null, coDiem ? cacDiem.indexOf(Number(d.diem)) + 1 : null]);
    }
    await c.query(`UPDATE tuan SET trang_thai = 'DA_CHOT' WHERE id = $1`, [tuanId]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "tuan", banGhiId: tuanId, hanhDong: "CHOT", moi: { tuan: t.ten, phienBan: so, soLop: dong.length } });
    return { ten: t.ten, soLop: dong.length, phienBan: so };
  });
}

/** Mở chốt ngay (bắt buộc lý do). Kết quả lần chốt trước vẫn giữ trong lịch sử. */
export async function moChot(p: PhienTruong, v: { tuanId: string; lyDo: string }, ip?: string | null): Promise<string> {
  const vt = batBuocChot(p);
  kiemTra(ID, v.tuanId);
  const lyDo = kiemTra(LY_DO_MO, v.lyDo);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const t = await tuanKhoa(c, nh.id, v.tuanId);
    if (t.trang_thai !== "DA_CHOT") throw new LoiNghiepVu(`${t.ten} đang mở, không cần mở chốt.`);
    const pb = (await c.query(`SELECT id FROM ket_qua_tuan_phien_ban WHERE tuan_id = $1 AND hien_hanh`, [v.tuanId])).rows[0];
    if (!pb) throw new LoiNghiepVu("Không tìm thấy kết quả đã chốt của tuần này.");
    const id = String((await c.query(
      `INSERT INTO mo_chot (truong_id, nam_hoc_id, loai, tuan_id, phien_ban_bi_thay_tuan_id, ly_do, nguoi_de_nghi_id, vai_tro_de_nghi,
                            nguoi_xac_nhan_id, vai_tro_xac_nhan, xac_nhan_luc, trang_thai)
       VALUES ($1,$2,'TUAN',$3,$4,$5,$6,$7,$6,$7,now(),'DA_MO') RETURNING id`,
      [p.truong.id, nh.id, v.tuanId, pb.id, lyDo, p.nguoiDung.id, vt])).rows[0].id);
    await c.query(`UPDATE ket_qua_tuan_phien_ban SET hien_hanh = false, bi_thay_luc = now() WHERE id = $1`, [pb.id]);
    await c.query(`UPDATE tuan SET trang_thai = 'MO' WHERE id = $1`, [v.tuanId]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "mo_chot", banGhiId: id, hanhDong: "XAC_NHAN_MO_CHOT", lyDo, moi: { tuan: t.ten } });
    return `Đã mở chốt ${t.ten}. Sửa xong nhớ chốt lại.`;
  });
}
