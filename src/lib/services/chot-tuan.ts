// Chốt / mở chốt kết quả thi đua tuần (G0_FINAL: lock/unlock).
// - Chốt: Phụ trách thi đua hoặc Đoàn trường. Mọi lớp đang hoạt động phải có điểm hoặc "Không chấm".
//   Lưu một phiên bản kết quả (điểm + thứ hạng dense) rồi đặt tuần = DA_CHOT; CSDL từ chối mọi thay đổi điểm/ghi nhận sau đó.
// - Mở chốt: một người đề nghị (lý do ≥ 5 ký tự), một người KHÁC giữ vai trò KHÁC (PT ↔ ĐT) xác nhận.
//   Phiên bản cũ được giữ (đánh dấu bị thay thế), chốt lại tạo phiên bản mới.
import { z } from "zod";
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { TEN_VAI_TRO } from "@/lib/vai-tro";

type VaiTroChot = "PHU_TRACH" | "DOAN_TRUONG";
const VT_CHOT: VaiTroChot[] = ["PHU_TRACH", "DOAN_TRUONG"];
const LY_DO_MO = z.string().trim().min(5, "Lý do mở chốt cần ít nhất 5 ký tự.").max(500, "Lý do quá dài.");

function vaiTroChotCua(p: PhienTruong): VaiTroChot[] {
  return VT_CHOT.filter((v) => coVaiTro(p, v));
}
function batBuocChot(p: PhienTruong): VaiTroChot {
  if (p.nguoiDung.phaiDoiMk) throw new KhongCoQuyen("Bạn cần đổi mật khẩu trước khi sử dụng.");
  const vt = vaiTroChotCua(p);
  if (!vt.length) throw new KhongCoQuyen("Chỉ Phụ trách thi đua hoặc Đoàn trường được chốt / mở chốt tuần.");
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

export type YeuCauMoChot = {
  id: string; lyDo: string; nguoiDeNghi: string; vaiTroDeNghi: string; deNghiLuc: string;
  laCuaToi: boolean; toiXacNhanDuoc: boolean;
};
export type TrangThaiChot = {
  trangThai: "MO" | "DA_CHOT";
  duocChot: boolean;
  phienBan: { so: number; chotLuc: string; nguoiChot: string } | null;
  yeuCau: YeuCauMoChot | null;
  lanMoGanNhat: { lyDo: string; nguoiDeNghi: string; nguoiXacNhan: string | null; luc: string } | null;
};

export async function trangThaiChot(p: PhienTruong, tuanId: string): Promise<TrangThaiChot> {
  kiemTra(ID, tuanId);
  const nh = namHoc(p);
  const cuaToi = vaiTroChotCua(p);
  return giaoDich(nguCanh(p), async (c) => {
    const t = (await c.query(`SELECT trang_thai FROM tuan WHERE id = $1 AND nam_hoc_id = $2`, [tuanId, nh.id])).rows[0];
    if (!t) throw new LoiNghiepVu("Không tìm thấy tuần.");
    const pb = (await c.query(
      `SELECT k.phien_ban, k.chot_luc, n.ho_ten FROM ket_qua_tuan_phien_ban k JOIN nguoi_dung n ON n.id = k.chot_boi_id
        WHERE k.tuan_id = $1 AND k.hien_hanh`, [tuanId])).rows[0];
    const yc = (await c.query(
      `SELECT m.id, m.ly_do, m.vai_tro_de_nghi, m.de_nghi_luc, m.nguoi_de_nghi_id, n.ho_ten
         FROM mo_chot m JOIN nguoi_dung n ON n.id = m.nguoi_de_nghi_id
        WHERE m.tuan_id = $1 AND m.loai = 'TUAN' AND m.trang_thai = 'CHO_XAC_NHAN'`, [tuanId])).rows[0];
    const mo = (await c.query(
      `SELECT m.ly_do, m.xac_nhan_luc, a.ho_ten AS de_nghi, b.ho_ten AS xac_nhan
         FROM mo_chot m JOIN nguoi_dung a ON a.id = m.nguoi_de_nghi_id LEFT JOIN nguoi_dung b ON b.id = m.nguoi_xac_nhan_id
        WHERE m.tuan_id = $1 AND m.loai = 'TUAN' AND m.trang_thai = 'DA_MO' ORDER BY m.xac_nhan_luc DESC LIMIT 1`, [tuanId])).rows[0];
    return {
      trangThai: t.trang_thai,
      duocChot: cuaToi.length > 0 && !p.nguoiDung.phaiDoiMk,
      phienBan: pb ? { so: pb.phien_ban, chotLuc: new Date(pb.chot_luc).toISOString(), nguoiChot: pb.ho_ten } : null,
      yeuCau: yc ? {
        id: String(yc.id), lyDo: yc.ly_do, nguoiDeNghi: yc.ho_ten, vaiTroDeNghi: TEN_VAI_TRO[yc.vai_tro_de_nghi as VaiTroChot],
        deNghiLuc: new Date(yc.de_nghi_luc).toISOString(),
        laCuaToi: String(yc.nguoi_de_nghi_id) === p.nguoiDung.id,
        toiXacNhanDuoc: String(yc.nguoi_de_nghi_id) !== p.nguoiDung.id && cuaToi.some((v) => v !== yc.vai_tro_de_nghi),
      } : null,
      lanMoGanNhat: mo ? { lyDo: mo.ly_do, nguoiDeNghi: mo.de_nghi, nguoiXacNhan: mo.xac_nhan, luc: new Date(mo.xac_nhan_luc).toISOString() } : null,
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

/** Đề nghị mở chốt: cần người khác giữ vai trò khác xác nhận. */
export async function deNghiMoChot(p: PhienTruong, v: { tuanId: string; lyDo: string }, ip?: string | null) {
  const vt = batBuocChot(p);
  kiemTra(ID, v.tuanId);
  const lyDo = kiemTra(LY_DO_MO, v.lyDo);
  const nh = namHoc(p);
  const khac: VaiTroChot = vt === "PHU_TRACH" ? "DOAN_TRUONG" : "PHU_TRACH";
  await giaoDich(nguCanh(p), async (c) => {
    const t = await tuanKhoa(c, nh.id, v.tuanId);
    if (t.trang_thai !== "DA_CHOT") throw new LoiNghiepVu(`${t.ten} đang mở, không cần mở chốt.`);
    const daCo = (await c.query(`SELECT 1 FROM mo_chot WHERE tuan_id = $1 AND loai = 'TUAN' AND trang_thai = 'CHO_XAC_NHAN'`, [v.tuanId])).rowCount;
    if (daCo) throw new LoiNghiepVu("Đã có đề nghị mở chốt đang chờ xác nhận.");
    const nguoiKhac = (await c.query(
      `SELECT 1 FROM vai_tro_nguoi_dung v JOIN nguoi_dung n ON n.id = v.nguoi_dung_id
        WHERE v.vai_tro = $1 AND v.thu_hoi_luc IS NULL AND n.kich_hoat AND n.id <> $2 LIMIT 1`, [khac, p.nguoiDung.id])).rowCount;
    if (!nguoiKhac) {
      throw new LoiNghiepVu(`Mở chốt cần một người khác có vai trò ${TEN_VAI_TRO[khac]} xác nhận, nhưng trường chưa có tài khoản nào như vậy. Quản trị trường tạo tài khoản ${TEN_VAI_TRO[khac]} ở Quản trị › Tài khoản.`);
    }
    const pb = (await c.query(`SELECT id FROM ket_qua_tuan_phien_ban WHERE tuan_id = $1 AND hien_hanh`, [v.tuanId])).rows[0];
    if (!pb) throw new LoiNghiepVu("Không tìm thấy kết quả đã chốt của tuần này.");
    const id = String((await c.query(
      `INSERT INTO mo_chot (truong_id, nam_hoc_id, loai, tuan_id, phien_ban_bi_thay_tuan_id, ly_do, nguoi_de_nghi_id, vai_tro_de_nghi)
       VALUES ($1,$2,'TUAN',$3,$4,$5,$6,$7) RETURNING id`, [p.truong.id, nh.id, v.tuanId, pb.id, lyDo, p.nguoiDung.id, vt])).rows[0].id);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "mo_chot", banGhiId: id, hanhDong: "DE_NGHI_MO_CHOT", lyDo, moi: { tuan: t.ten } });
  });
}

/** Xác nhận (dongY = true) hoặc từ chối đề nghị mở chốt. */
export async function xuLyMoChot(p: PhienTruong, v: { id: string; dongY: boolean; ghiChu?: string }, ip?: string | null): Promise<string> {
  batBuocChot(p);
  kiemTra(ID, v.id);
  const nh = namHoc(p);
  const ghiChu = v.ghiChu?.trim().slice(0, 500) || null;
  return giaoDich(nguCanh(p), async (c) => {
    const m = (await c.query(`SELECT id, tuan_id, nguoi_de_nghi_id, vai_tro_de_nghi, phien_ban_bi_thay_tuan_id, trang_thai FROM mo_chot WHERE id = $1 AND loai = 'TUAN' FOR UPDATE`, [v.id])).rows[0];
    if (!m || m.trang_thai !== "CHO_XAC_NHAN") throw new LoiNghiepVu("Đề nghị không còn chờ xác nhận.");
    if (String(m.nguoi_de_nghi_id) === p.nguoiDung.id) throw new KhongCoQuyen("Bạn không thể tự xác nhận đề nghị của mình.");
    const vt = vaiTroChotCua(p).find((x) => x !== m.vai_tro_de_nghi);
    if (!vt) throw new KhongCoQuyen(`Đề nghị của ${TEN_VAI_TRO[m.vai_tro_de_nghi as VaiTroChot]} phải do người có vai trò khác xác nhận.`);
    const t = await tuanKhoa(c, nh.id, String(m.tuan_id));
    await c.query(
      `UPDATE mo_chot SET trang_thai = $2, nguoi_xac_nhan_id = $3, vai_tro_xac_nhan = $4, xac_nhan_luc = now(), ghi_chu_xu_ly = $5 WHERE id = $1`,
      [v.id, v.dongY ? "DA_MO" : "TU_CHOI", p.nguoiDung.id, vt, ghiChu]);
    if (v.dongY) {
      await c.query(`UPDATE ket_qua_tuan_phien_ban SET hien_hanh = false, bi_thay_luc = now() WHERE id = $1 AND hien_hanh`, [m.phien_ban_bi_thay_tuan_id]);
      await c.query(`UPDATE tuan SET trang_thai = 'MO' WHERE id = $1`, [m.tuan_id]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), {
      bang: "mo_chot", banGhiId: v.id, hanhDong: v.dongY ? "XAC_NHAN_MO_CHOT" : "TU_CHOI_MO_CHOT", lyDo: ghiChu, moi: { tuan: t.ten },
    });
    return v.dongY ? `Đã mở chốt ${t.ten}. Sửa xong nhớ chốt lại.` : `Đã từ chối mở chốt ${t.ten}.`;
  });
}

/** Người đề nghị rút lại đề nghị mở chốt. */
export async function rutDeNghiMoChot(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocChot(p);
  kiemTra(ID, id);
  await giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `UPDATE mo_chot SET trang_thai = 'RUT_LAI' WHERE id = $1 AND loai = 'TUAN' AND trang_thai = 'CHO_XAC_NHAN' AND nguoi_de_nghi_id = $2 RETURNING id`,
      [id, p.nguoiDung.id]);
    if (!r.rowCount) throw new LoiNghiepVu("Không rút lại được (đề nghị đã được xử lý hoặc không phải của bạn).");
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "mo_chot", banGhiId: id, hanhDong: "RUT_DE_NGHI_MO_CHOT" });
  });
}

/** Các đề nghị mở chốt mà người này có thể xác nhận (cho Tổng quan / chuông). */
export async function deNghiChoToi(p: PhienTruong): Promise<{ id: string; tuanId: string; tenTuan: string; nguoiDeNghi: string; lyDo: string; luc: string }[]> {
  const cuaToi = vaiTroChotCua(p);
  if (!cuaToi.length || !p.namHoc) return [];
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT m.id, m.tuan_id, t.ten, n.ho_ten, m.ly_do, m.de_nghi_luc
         FROM mo_chot m JOIN tuan t ON t.id = m.tuan_id JOIN nguoi_dung n ON n.id = m.nguoi_de_nghi_id
        WHERE m.nam_hoc_id = $1 AND m.loai = 'TUAN' AND m.trang_thai = 'CHO_XAC_NHAN'
          AND m.nguoi_de_nghi_id <> $2 AND EXISTS (SELECT 1 FROM unnest($3::text[]) v WHERE v <> m.vai_tro_de_nghi)
        ORDER BY m.de_nghi_luc`, [p.namHoc!.id, p.nguoiDung.id, cuaToi]);
    return r.rows.map((x) => ({ id: String(x.id), tuanId: String(x.tuan_id), tenTuan: x.ten, nguoiDeNghi: x.ho_ten, lyDo: x.ly_do, luc: new Date(x.de_nghi_luc).toISOString() }));
  });
}
