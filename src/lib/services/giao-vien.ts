// Giáo viên của năm học và phân công giáo viên chủ nhiệm / bộ môn cho từng lớp.
import { z } from "zod";
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { HO_TEN, ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";
import { xepTheoTen } from "@/lib/dinh-dang";

export const SUA_GV: VaiTro[] = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"];
const XEM_GV: VaiTro[] = [...SUA_GV, "BGH", "GVCN"];
const MON = z.string().trim().max(100, "Tên môn quá dài.");
const SDT = z.string().trim().regex(/^$|^[0-9+ .-]{8,15}$/, "Số điện thoại không hợp lệ.");

export type GiaoVien = { id: string; hoTen: string; mon: string | null; dienThoai: string | null; dangDung: boolean };

function namHoc(p: PhienTruong) {
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  return p.namHoc;
}
const rongThanhNull = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

export async function danhSachGiaoVien(p: PhienTruong, chiDangDung = false): Promise<GiaoVien[]> {
  batBuocVaiTro(p, ...XEM_GV);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT id, ho_ten, mon, dien_thoai, dang_dung FROM giao_vien WHERE nam_hoc_id = $1 ${chiDangDung ? "AND dang_dung" : ""}`, [nh.id]);
    return xepTheoTen(r.rows, (x) => x.ho_ten).map((x) => ({
      id: String(x.id), hoTen: x.ho_ten, mon: x.mon, dienThoai: x.dien_thoai, dangDung: x.dang_dung,
    }));
  });
}

/** Thêm nhiều giáo viên: mỗi dòng "Họ tên; Môn; Số điện thoại" (dấu ; hoặc Tab, môn và SĐT có thể bỏ trống). */
export async function themNhieuGiaoVien(p: PhienTruong, vanBan: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  const nh = namHoc(p);
  const dong = vanBan.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!dong.length) throw new LoiNghiepVu("Chưa có giáo viên nào.");
  if (dong.length > 200) throw new LoiNghiepVu("Mỗi lần thêm tối đa 200 giáo viên.");
  const ds = dong.map((d, i) => {
    const [ten, mon, sdt] = d.split(/\t|;/).map((s) => s.trim());
    try {
      return { hoTen: kiemTra(HO_TEN, ten ?? ""), mon: rongThanhNull(kiemTra(MON, mon ?? "")), dienThoai: rongThanhNull(kiemTra(SDT, sdt ?? "")) };
    } catch (e) {
      throw new LoiNghiepVu(`Dòng ${i + 1}: ${(e as Error).message}`);
    }
  });
  return giaoDich(nguCanh(p), async (c) => {
    for (const g of ds) {
      const r = await c.query(
        `INSERT INTO giao_vien (truong_id, nam_hoc_id, ho_ten, mon, dien_thoai) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [p.truong.id, nh.id, g.hoTen, g.mon, g.dienThoai]);
      await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "giao_vien", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: g });
    }
    return ds.length;
  });
}

export async function suaGiaoVien(p: PhienTruong, id: string, v: { hoTen: string; mon: string; dienThoai: string; dangDung: boolean }, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  kiemTra(ID, id);
  const moi = { hoTen: kiemTra(HO_TEN, v.hoTen), mon: rongThanhNull(kiemTra(MON, v.mon)), dienThoai: rongThanhNull(kiemTra(SDT, v.dienThoai)), dangDung: v.dangDung };
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT ho_ten, mon, dien_thoai, dang_dung FROM giao_vien WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy giáo viên.");
    await c.query(`UPDATE giao_vien SET ho_ten = $2, mon = $3, dien_thoai = $4, dang_dung = $5 WHERE id = $1`,
      [id, moi.hoTen, moi.mon, moi.dienThoai, moi.dangDung]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "giao_vien", banGhiId: id, hanhDong: "SUA", cu, moi });
  });
}

// ---------- Phân công theo lớp ----------
export type PhanCongLop = {
  lopId: string; tenLop: string;
  chuNhiem: { id: string; giaoVienId: string; hoTen: string } | null;
  boMon: { id: string; giaoVienId: string; hoTen: string; mon: string | null }[];
};

export async function phanCongTheoLop(p: PhienTruong): Promise<PhanCongLop[]> {
  batBuocVaiTro(p, ...XEM_GV);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const lop = await c.query(`SELECT id, ten FROM lop WHERE nam_hoc_id = $1 AND dang_dung ORDER BY khoi NULLS LAST, length(ten), ten`, [nh.id]);
    const pc = await c.query(
      `SELECT pc.id, pc.lop_id, pc.giao_vien_id, pc.loai, pc.mon, g.ho_ten
         FROM phan_cong_gv pc JOIN giao_vien g ON g.id = pc.giao_vien_id WHERE pc.nam_hoc_id = $1 ORDER BY pc.mon NULLS LAST, pc.id`, [nh.id]);
    const kq = new Map<string, PhanCongLop>(lop.rows.map((l) => [String(l.id), { lopId: String(l.id), tenLop: l.ten, chuNhiem: null, boMon: [] }]));
    for (const x of pc.rows) {
      const l = kq.get(String(x.lop_id));
      if (!l) continue;
      const m = { id: String(x.id), giaoVienId: String(x.giao_vien_id), hoTen: x.ho_ten as string };
      if (x.loai === "CHU_NHIEM") l.chuNhiem = m;
      else l.boMon.push({ ...m, mon: x.mon });
    }
    return [...kq.values()];
  });
}

async function kiemTraLopGv(c: PoolClient, namHocId: string, lopId: string, gvId: string) {
  const l = (await c.query(`SELECT ten FROM lop WHERE id = $1 AND nam_hoc_id = $2`, [lopId, namHocId])).rows[0];
  if (!l) throw new LoiNghiepVu("Không tìm thấy lớp trong năm học hiện tại.");
  const g = (await c.query(`SELECT ho_ten FROM giao_vien WHERE id = $1 AND nam_hoc_id = $2 AND dang_dung`, [gvId, namHocId])).rows[0];
  if (!g) throw new LoiNghiepVu("Không tìm thấy giáo viên trong năm học hiện tại.");
  return { tenLop: l.ten as string, hoTen: g.ho_ten as string };
}

/** Đặt (hoặc bỏ, khi giaoVienId rỗng) giáo viên chủ nhiệm của lớp. Mỗi lớp một GVCN. */
export async function datChuNhiem(p: PhienTruong, lopId: string, giaoVienId: string | null, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  const nh = namHoc(p);
  kiemTra(ID, lopId);
  if (giaoVienId) kiemTra(ID, giaoVienId);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`DELETE FROM phan_cong_gv WHERE lop_id = $1 AND loai = 'CHU_NHIEM' RETURNING giao_vien_id`, [lopId])).rows[0];
    if (giaoVienId) {
      await kiemTraLopGv(c, nh.id, lopId, giaoVienId);
      await c.query(`INSERT INTO phan_cong_gv (truong_id, nam_hoc_id, lop_id, giao_vien_id, loai) VALUES ($1,$2,$3,$4,'CHU_NHIEM')`,
        [p.truong.id, nh.id, lopId, giaoVienId]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "phan_cong_gv", banGhiId: lopId, hanhDong: "SUA",
      cu: { chuNhiem: cu?.giao_vien_id ?? null }, moi: { chuNhiem: giaoVienId } });
  });
}

export async function themBoMon(p: PhienTruong, v: { lopId: string; giaoVienId: string; mon: string }, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  const nh = namHoc(p);
  const lopId = kiemTra(ID, v.lopId), gvId = kiemTra(ID, v.giaoVienId);
  return giaoDich(nguCanh(p), async (c) => {
    const { hoTen } = await kiemTraLopGv(c, nh.id, lopId, gvId);
    let mon = rongThanhNull(kiemTra(MON, v.mon));
    if (!mon) mon = (await c.query(`SELECT mon FROM giao_vien WHERE id = $1`, [gvId])).rows[0]?.mon ?? null;
    try {
      const r = await c.query(
        `INSERT INTO phan_cong_gv (truong_id, nam_hoc_id, lop_id, giao_vien_id, loai, mon) VALUES ($1,$2,$3,$4,'BO_MON',$5) RETURNING id`,
        [p.truong.id, nh.id, lopId, gvId, mon]);
      await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "phan_cong_gv", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: { lopId, gvId, mon } });
      return String(r.rows[0].id);
    } catch (e) {
      if ((e as { constraint?: string }).constraint === "pcgv_bo_mon_uq") throw new LoiNghiepVu(`${hoTen} đã dạy ${mon ?? "lớp"} này.`);
      throw e;
    }
  });
}

export async function xoaBoMon(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, ...SUA_GV);
  kiemTra(ID, id);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`DELETE FROM phan_cong_gv WHERE id = $1 AND loai = 'BO_MON' RETURNING lop_id, giao_vien_id, mon`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy phân công.");
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "phan_cong_gv", banGhiId: id, hanhDong: "HUY", cu });
  });
}
