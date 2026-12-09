// Danh sách học sinh theo lớp (năm học hiện tại). PT, Đoàn trường, Quản trị trường quản lý mọi lớp;
// GVCN quản lý lớp mình. Cờ đỏ chỉ đọc (để chọn học sinh khi ghi nhận).
import { z } from "zod";
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { HO_TEN, ID, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";
import { xepTheoTen } from "@/lib/dinh-dang";

const QUAN_LY: VaiTro[] = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"];
export type HocSinh = {
  id: string; lopId: string; stt: number | null; hoTen: string; dangDung: boolean;
  ngaySinh: string | null; gioiTinh: string | null; doanVien: boolean | null; choO: string | null; ghiChu: string | null;
  diaChi: string | null; cccd: string | null; // chỉ người quản lý danh sách mới nhận được
};

function namHoc(p: PhienTruong) {
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  return p.namHoc;
}

/** Vai trò dùng để sửa danh sách lớp này; GVCN chỉ lớp mình. */
function quyenSua(p: PhienTruong, lopId: string): VaiTro {
  const ql = p.vaiTro.find((v) => QUAN_LY.includes(v.vaiTro));
  if (ql) return batBuocVaiTro(p, ql.vaiTro);
  if (p.vaiTro.some((v) => v.vaiTro === "GVCN" && v.lopId === lopId)) return batBuocVaiTro(p, "GVCN");
  throw new KhongCoQuyen();
}
export function coTheSuaHocSinh(p: PhienTruong, lopId: string) {
  return coVaiTro(p, ...QUAN_LY) || p.vaiTro.some((v) => v.vaiTro === "GVCN" && v.lopId === lopId);
}

async function kiemTraLop(c: PoolClient, namHocId: string, lopId: string) {
  const l = (await c.query(`SELECT ten FROM lop WHERE id = $1 AND nam_hoc_id = $2`, [lopId, namHocId])).rows[0];
  if (!l) throw new LoiNghiepVu("Không tìm thấy lớp trong năm học hiện tại.");
  return l.ten as string;
}

export async function danhSachHocSinh(p: PhienTruong, lopId: string, chiDangDung = false): Promise<HocSinh[]> {
  batBuocVaiTro(p, ...QUAN_LY, "BGH", "GVCN", "CO_DO");
  kiemTra(ID, lopId);
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    await kiemTraLop(c, nh.id, lopId);
    const r = await c.query(
      `SELECT id, lop_id, stt, ho_ten, dang_dung, ngay_sinh, gioi_tinh, doan_vien, cho_o, ghi_chu, dia_chi, cccd
         FROM hoc_sinh WHERE lop_id = $1 ${chiDangDung ? "AND dang_dung" : ""} ORDER BY stt NULLS LAST, ho_ten`, [lopId]);
    const day = coTheSuaHocSinh(p, lopId);
    return xepTheoTen(r.rows, (x) => x.ho_ten).map((x) => ({
      id: String(x.id), lopId: String(x.lop_id), stt: x.stt, hoTen: x.ho_ten, dangDung: x.dang_dung,
      ngaySinh: x.ngay_sinh, gioiTinh: x.gioi_tinh, doanVien: x.doan_vien, choO: x.cho_o, ghiChu: x.ghi_chu,
      diaChi: day ? x.dia_chi : null, cccd: day ? x.cccd : null,
    }));
  });
}

/** Thêm nhiều học sinh bằng cách dán: mỗi dòng một em, có thể kèm STT ở đầu ("1  Nguyễn Văn An" hoặc "1<Tab>Nguyễn Văn An"). */
export async function themNhieuHocSinh(p: PhienTruong, lopId: string, vanBan: string, ip?: string | null) {
  kiemTra(ID, lopId);
  const vt = quyenSua(p, lopId);
  const nh = namHoc(p);
  const dong = vanBan.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (dong.length === 0) throw new LoiNghiepVu("Chưa có tên học sinh nào.");
  if (dong.length > 100) throw new LoiNghiepVu("Mỗi lần thêm tối đa 100 học sinh.");
  const ds = dong.map((s, i) => {
    const m = s.match(/^(\d{1,3})[.)]?\s+(.+)$/) ?? s.match(/^(\d{1,3})\t(.+)$/);
    const hoTen = (m ? m[2] : s).split("\t")[0].replace(/\s+/g, " ").trim();
    const r = HO_TEN.safeParse(hoTen);
    if (!r.success) throw new LoiNghiepVu(`Dòng ${i + 1}: ${r.error.issues[0].message}`);
    return { stt: m ? Number(m[1]) : null, hoTen: r.data };
  });
  return giaoDich(nguCanh(p), async (c) => {
    const tenLop = await kiemTraLop(c, nh.id, lopId);
    const sttMax = (await c.query(`SELECT coalesce(max(stt),0)::int AS m FROM hoc_sinh WHERE lop_id = $1`, [lopId])).rows[0].m as number;
    let tiep = sttMax;
    for (const h of ds) {
      const stt = h.stt ?? ++tiep;
      if (h.stt) tiep = Math.max(tiep, h.stt);
      await c.query(`INSERT INTO hoc_sinh (truong_id, nam_hoc_id, lop_id, stt, ho_ten) VALUES ($1,$2,$3,$4,$5)`,
        [p.truong.id, nh.id, lopId, stt, h.hoTen]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "hoc_sinh", banGhiId: lopId, hanhDong: "THEM", moi: { lop: tenLop, soHocSinh: ds.length } });
    return ds.length;
  });
}

const SUA = z.object({ hoTen: HO_TEN, stt: z.string().trim().regex(/^\d{0,3}$/, "STT phải là số."), dangDung: z.boolean() });

export async function suaHocSinh(p: PhienTruong, id: string, v: { hoTen: string; stt: string; dangDung: boolean }, ip?: string | null) {
  kiemTra(ID, id);
  const d = kiemTra(SUA, v);
  const nh = namHoc(p);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT lop_id, stt, ho_ten, dang_dung FROM hoc_sinh WHERE id = $1 AND nam_hoc_id = $2 FOR UPDATE`, [id, nh.id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy học sinh.");
    const vt = quyenSua(p, String(cu.lop_id));
    await c.query(`UPDATE hoc_sinh SET ho_ten = $2, stt = $3, dang_dung = $4 WHERE id = $1`, [id, d.hoTen, d.stt === "" ? null : Number(d.stt), d.dangDung]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "hoc_sinh", banGhiId: id, hanhDong: "SUA", cu, moi: d });
  });
}

/** Tên học sinh đang học của mọi lớp trong năm học (để chọn nhanh, ví dụ khi thêm cờ đỏ). */
export async function tenHocSinhTheoLop(p: PhienTruong): Promise<{ id: string; lopId: string; hoTen: string }[]> {
  batBuocVaiTro(p, ...QUAN_LY, "BGH", "GVCN", "CO_DO");
  const nh = namHoc(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT id, lop_id, ho_ten FROM hoc_sinh WHERE nam_hoc_id = $1 AND dang_dung ORDER BY lop_id, stt NULLS LAST, ho_ten`, [nh.id]);
    return xepTheoTen(r.rows.map((x) => ({ id: String(x.id), lopId: String(x.lop_id), hoTen: x.ho_ten as string })), (h) => h.hoTen);
  });
}
