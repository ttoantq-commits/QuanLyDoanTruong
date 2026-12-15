// Xóa mục cấu hình nhập nhầm. Thử xóa hẳn; nếu còn dữ liệu liên quan (điểm, ghi nhận, tài khoản…)
// thì không xóa mà chuyển sang Ngừng để giữ lịch sử.
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";

const conLienQuan = (e: unknown) => (e as { code?: string }).code === "23503";

/** Chạy các lệnh xóa trong savepoint; trả false nếu còn dữ liệu tham chiếu (đã hoàn tác). */
async function thuXoa(c: PoolClient, lenh: [string, unknown[]][]): Promise<boolean> {
  await c.query("SAVEPOINT xoa");
  try {
    for (const [sql, ts] of lenh) await c.query(sql, ts);
    await c.query("RELEASE SAVEPOINT xoa");
    return true;
  } catch (e) {
    await c.query("ROLLBACK TO SAVEPOINT xoa");
    if (conLienQuan(e)) return false;
    throw e;
  }
}

async function xoaHoacNgung(
  p: PhienTruong, vt: VaiTro, ip: string | null | undefined,
  v: { bang: string; id: string; ten: string; lenh: [string, unknown[]][]; ngung: string; cu: unknown },
): Promise<string> {
  return giaoDich(nguCanh(p), async (c) => {
    const ai = nguoiThucHien(p, vt, ip);
    if (await thuXoa(c, v.lenh)) {
      await ghiLichSu(c, ai, { bang: v.bang, banGhiId: v.id, hanhDong: "HUY", cu: v.cu, lyDo: "Xóa" });
      return `Đã xóa ${v.ten}.`;
    }
    await c.query(v.ngung, [v.id]);
    await ghiLichSu(c, ai, { bang: v.bang, banGhiId: v.id, hanhDong: "SUA", cu: v.cu, moi: { dangDung: false }, lyDo: "Xóa nhưng còn dữ liệu liên quan" });
    return `${v.ten} đã có dữ liệu (điểm, ghi nhận…) nên chuyển sang Ngừng, không xóa hẳn.`;
  });
}

async function mot(p: PhienTruong, sql: string, id: string) {
  return giaoDich(nguCanh(p), async (c) => (await c.query(sql, [id])).rows[0]);
}

export async function xoaLop(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, id);
  const cu = await mot(p, `SELECT ten, si_so FROM lop WHERE id = $1`, id);
  if (!cu) throw new LoiNghiepVu("Không tìm thấy lớp.");
  return xoaHoacNgung(p, vt, ip, {
    bang: "lop", id, ten: `lớp ${cu.ten}`, cu, ngung: `UPDATE lop SET dang_dung = false WHERE id = $1`,
    lenh: [
      [`DELETE FROM phan_cong WHERE lop_cham_id = $1 OR lop_bi_cham_id = $1`, [id]],
      [`DELETE FROM phan_cong_gv WHERE lop_id = $1`, [id]],
      [`DELETE FROM lop WHERE id = $1`, [id]],
    ],
  });
}

export async function xoaHocSinh(p: PhienTruong, id: string, ip?: string | null) {
  kiemTra(ID, id);
  const cu = await mot(p, `SELECT lop_id, ho_ten, cccd FROM hoc_sinh WHERE id = $1`, id);
  if (!cu) throw new LoiNghiepVu("Không tìm thấy học sinh.");
  const ql = p.vaiTro.find((v) => (["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"] as VaiTro[]).includes(v.vaiTro));
  const vt = ql ? batBuocVaiTro(p, ql.vaiTro)
    : p.vaiTro.some((v) => v.vaiTro === "GVCN" && v.lopId === String(cu.lop_id)) ? batBuocVaiTro(p, "GVCN") : null;
  if (!vt) throw new KhongCoQuyen();
  return xoaHoacNgung(p, vt, ip, {
    bang: "hoc_sinh", id, ten: cu.ho_ten, cu, ngung: `UPDATE hoc_sinh SET dang_dung = false WHERE id = $1`,
    lenh: [[`DELETE FROM hoc_sinh WHERE id = $1`, [id]]],
  });
}

export async function xoaCoDo(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, id);
  const cu = await mot(p, `SELECT ho_ten, lop_id FROM co_do WHERE id = $1`, id);
  if (!cu) throw new LoiNghiepVu("Không tìm thấy thành viên cờ đỏ.");
  return xoaHoacNgung(p, vt, ip, {
    bang: "co_do", id, ten: cu.ho_ten, cu, ngung: `UPDATE co_do SET dang_dung = false WHERE id = $1`,
    lenh: [[`DELETE FROM co_do WHERE id = $1`, [id]]],
  });
}

export async function xoaTieuChi(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG");
  kiemTra(ID, id);
  const cu = await mot(p, `SELECT stt, ten, diem FROM tieu_chi WHERE id = $1`, id);
  if (!cu) throw new LoiNghiepVu("Không tìm thấy mục barem.");
  return xoaHoacNgung(p, vt, ip, {
    bang: "tieu_chi", id, ten: `mục "${cu.ten}"`, cu, ngung: `UPDATE tieu_chi SET dang_dung = false, sua_luc = now() WHERE id = $1`,
    lenh: [[`DELETE FROM tieu_chi WHERE id = $1`, [id]]],
  });
}

/** Năm học chỉ xóa được khi chưa có lớp, điểm…; không xóa năm học hiện tại. */
export async function xoaNamHoc(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, id);
  return giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT ten, hien_tai FROM nam_hoc WHERE id = $1`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy năm học.");
    if (cu.hien_tai) throw new LoiNghiepVu("Không xóa năm học hiện tại. Hãy chọn năm khác làm năm hiện tại trước.");
    const xong = await thuXoa(c, [
      [`DELETE FROM dot_tuan WHERE dot_id IN (SELECT id FROM dot_thi_dua WHERE nam_hoc_id = $1)`, [id]],
      [`DELETE FROM dot_thi_dua WHERE nam_hoc_id = $1`, [id]],
      [`DELETE FROM tuan WHERE nam_hoc_id = $1`, [id]],
      [`DELETE FROM nguong_diem WHERE nam_hoc_id = $1`, [id]],
      [`DELETE FROM tieu_chi WHERE nam_hoc_id = $1`, [id]],
      [`DELETE FROM nam_hoc WHERE id = $1`, [id]],
    ]);
    if (!xong) throw new LoiNghiepVu(`Năm học ${cu.ten} đã có lớp hoặc dữ liệu nên không xóa được.`);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nam_hoc", banGhiId: id, hanhDong: "HUY", cu, lyDo: "Xóa" });
    return `Đã xóa năm học ${cu.ten}.`;
  });
}
