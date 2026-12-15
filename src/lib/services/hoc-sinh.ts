// Danh sách học sinh theo lớp (năm học hiện tại). PT, Đoàn trường, Quản trị trường quản lý mọi lớp;
// GVCN quản lý lớp mình. Cờ đỏ chỉ đọc (để chọn học sinh khi ghi nhận).
import { z } from "zod";
import type { PoolClient } from "pg";
import { giaoDich } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { HO_TEN, ID, canCccd, kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import type { VaiTro } from "@/lib/vai-tro";
import { xepTheoTen } from "@/lib/dinh-dang";

const QUAN_LY: VaiTro[] = ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG"];
export type HocSinh = {
  id: string; lopId: string; stt: number | null; hoTen: string; dangDung: boolean;
  ngaySinh: string | null; gioiTinh: string | null; doanVien: boolean | null; choO: string | null; ghiChu: string | null;
  diaChi: string | null; cccd: string | null; // chỉ người quản lý danh sách mới nhận được
  chucVu?: string[];
};

const NHAN_CV: Record<string, string> = {
  BI_THU: "Bí thư Đoàn trường", PHO_BI_THU: "Phó Bí thư Đoàn trường", UV_BTV: "UVBTV", UV_BCH: "UVBCH",
  BI_THU_CD: "Bí thư Chi đoàn", PHO_BI_THU_CD: "Phó Bí thư Chi đoàn", LOP_TRUONG: "Lớp trưởng", LOP_PHO: "Lớp phó",
};
const THU_CV = Object.keys(NHAN_CV);
const khoaHoTen = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/\s+/g, " ").trim();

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
      `SELECT id, lop_id, stt, ho_ten, dang_dung, ngay_sinh, gioi_tinh, doan_vien, cho_o, ghi_chu, dia_chi, cccd, nguoi_dung_id
         FROM hoc_sinh WHERE lop_id = $1 ${chiDangDung ? "AND dang_dung" : ""} ORDER BY stt NULLS LAST, ho_ten`, [lopId]);
    const day = coTheSuaHocSinh(p, lopId);
    // Chức vụ: Đoàn / cán sự lớp (chuc_vu_doan) + Cờ đỏ (đang hoạt động, theo tài khoản hoặc họ tên).
    const cv = new Map<string, string[]>();
    for (const x of (await c.query(
      `SELECT hoc_sinh_id, chuc_vu FROM chuc_vu_doan WHERE hoc_sinh_id IN (SELECT id FROM hoc_sinh WHERE lop_id = $1)`, [lopId])).rows
      .sort((a, b) => THU_CV.indexOf(a.chuc_vu) - THU_CV.indexOf(b.chuc_vu))) {
      const k = String(x.hoc_sinh_id);
      cv.set(k, [...(cv.get(k) ?? []), NHAN_CV[x.chuc_vu] ?? x.chuc_vu]);
    }
    const cd = (await c.query(`SELECT ho_ten, nguoi_dung_id FROM co_do WHERE lop_id = $1 AND dang_dung`, [lopId])).rows;
    const cdNd = new Set(cd.filter((x) => x.nguoi_dung_id).map((x) => String(x.nguoi_dung_id)));
    const cdTen = new Set(cd.map((x) => khoaHoTen(x.ho_ten)));
    for (const x of r.rows) {
      if ((x.nguoi_dung_id && cdNd.has(String(x.nguoi_dung_id))) || cdTen.has(khoaHoTen(x.ho_ten))) {
        const k = String(x.id);
        cv.set(k, [...(cv.get(k) ?? []), "Cờ đỏ"]);
      }
    }
    return xepTheoTen(r.rows, (x) => x.ho_ten).map((x) => ({
      id: String(x.id), lopId: String(x.lop_id), stt: x.stt, hoTen: x.ho_ten, dangDung: x.dang_dung,
      ngaySinh: x.ngay_sinh, gioiTinh: x.gioi_tinh, doanVien: x.doan_vien, choO: x.cho_o, ghiChu: x.ghi_chu,
      diaChi: day ? x.dia_chi : null, cccd: day ? x.cccd : null, chucVu: cv.get(String(x.id)) ?? [],
    }));
  });
}

/** CCCD đã dùng cho em khác trong năm học? Báo lỗi kèm tên, lớp. */
async function kiemTraCccdTrung(c: PoolClient, namHocId: string, cccd: string[], boQuaId?: string) {
  if (!cccd.length) return;
  const r = (await c.query(
    `SELECT h.cccd, h.ho_ten, l.ten FROM hoc_sinh h JOIN lop l ON l.id = h.lop_id WHERE h.nam_hoc_id = $1 AND h.cccd = ANY($2) AND ($3::bigint IS NULL OR h.id <> $3) LIMIT 1`,
    [namHocId, cccd, boQuaId ?? null])).rows[0];
  if (r) throw new LoiNghiepVu(`CCCD ${r.cccd} đã là của ${r.ho_ten} lớp ${r.ten}.`);
}

/** Thêm nhiều học sinh bằng cách dán: mỗi dòng "Họ tên; CCCD" (hoặc Tab), có thể kèm STT ở đầu ("1  Nguyễn Văn An<Tab>008210001234"). */
export async function themNhieuHocSinh(p: PhienTruong, lopId: string, vanBan: string, ip?: string | null) {
  kiemTra(ID, lopId);
  const vt = quyenSua(p, lopId);
  const nh = namHoc(p);
  const dong = vanBan.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (dong.length === 0) throw new LoiNghiepVu("Chưa có tên học sinh nào.");
  if (dong.length > 100) throw new LoiNghiepVu("Mỗi lần thêm tối đa 100 học sinh.");
  const ds = dong.map((s, i) => {
    const m = s.match(/^(\d{1,3})[.)]?\s+(.+)$/) ?? s.match(/^(\d{1,3})\t(.+)$/);
    const phan = (m ? m[2] : s).split(/\t|;/).map((x) => x.trim()).filter(Boolean);
    const cuoi = phan.length === 1 ? phan[0].match(/^(.*\D)\s+([\d.]{9,15})$/) : null; // "Nguyễn An 008210001234"
    if (cuoi) phan.splice(0, 1, cuoi[1], cuoi[2]);
    const hoTen = (phan[0] ?? "").replace(/\s+/g, " ");
    const r = HO_TEN.safeParse(hoTen);
    if (!r.success) throw new LoiNghiepVu(`Dòng ${i + 1}: ${r.error.issues[0].message}`);
    let cccd: string;
    try { cccd = canCccd(phan.slice(1).find((x) => /^[\d\s.]+$/.test(x)) ?? ""); }
    catch (e) { throw new LoiNghiepVu(`Dòng ${i + 1} (${r.data}): ${(e as Error).message}`); }
    return { stt: m ? Number(m[1]) : null, hoTen: r.data, cccd };
  });
  const lap = ds.findIndex((h, i) => ds.findIndex((x) => x.cccd === h.cccd) < i);
  if (lap >= 0) throw new LoiNghiepVu(`Dòng ${lap + 1}: CCCD ${ds[lap].cccd} bị lặp.`);
  return giaoDich(nguCanh(p), async (c) => {
    const tenLop = await kiemTraLop(c, nh.id, lopId);
    await kiemTraCccdTrung(c, nh.id, ds.map((h) => h.cccd));
    const sttMax = (await c.query(`SELECT coalesce(max(stt),0)::int AS m FROM hoc_sinh WHERE lop_id = $1`, [lopId])).rows[0].m as number;
    let tiep = sttMax;
    for (const h of ds) {
      const stt = h.stt ?? ++tiep;
      if (h.stt) tiep = Math.max(tiep, h.stt);
      await c.query(`INSERT INTO hoc_sinh (truong_id, nam_hoc_id, lop_id, stt, ho_ten, cccd) VALUES ($1,$2,$3,$4,$5,$6)`,
        [p.truong.id, nh.id, lopId, stt, h.hoTen, h.cccd]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "hoc_sinh", banGhiId: lopId, hanhDong: "THEM", moi: { lop: tenLop, soHocSinh: ds.length } });
    return ds.length;
  });
}

const SUA = z.object({ hoTen: HO_TEN, stt: z.string().trim().regex(/^\d{0,3}$/, "STT phải là số."), dangDung: z.boolean() });

/** Thông tin đầy đủ của một học sinh (form Thêm / Sửa). */
export type NhapHocSinh = {
  hoTen: string; stt: string; cccd: string; ngaySinh: string; gioiTinh: string; diaChi: string;
  doanVien: boolean; choO: string; ghiChu: string; dangDung?: boolean;
};
const CHI_TIET = z.object({
  hoTen: HO_TEN,
  stt: z.string().trim().regex(/^\d{0,3}$/, "STT phải là số."),
  ngaySinh: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chưa nhập ngày sinh (dd/mm/yyyy)."),
  gioiTinh: z.enum(["Nam", "Nữ"], { error: "Chưa chọn giới tính." }),
  diaChi: z.string().trim().min(1, "Chưa nhập địa chỉ.").max(300, "Địa chỉ quá dài."),
  doanVien: z.boolean(),
  choO: z.string().trim().max(100, "Chỗ ở quá dài."),
  ghiChu: z.string().trim().max(500, "Ghi chú quá dài."),
});
function docChiTiet(v: NhapHocSinh) {
  const d = kiemTra(CHI_TIET, v);
  return { ...d, cccd: canCccd(v.cccd), stt: d.stt === "" ? null : Number(d.stt), choO: d.choO || null, ghiChu: d.ghiChu || null };
}

/** Thêm một học sinh, nhập đủ thông tin (họ tên, CCCD, ngày sinh, giới tính, địa chỉ bắt buộc). */
export async function themHocSinh(p: PhienTruong, lopId: string, v: NhapHocSinh, ip?: string | null) {
  kiemTra(ID, lopId);
  const vt = quyenSua(p, lopId);
  const nh = namHoc(p);
  const d = docChiTiet(v);
  return giaoDich(nguCanh(p), async (c) => {
    const tenLop = await kiemTraLop(c, nh.id, lopId);
    await kiemTraCccdTrung(c, nh.id, [d.cccd]);
    const stt = d.stt ?? ((await c.query(`SELECT coalesce(max(stt),0)::int + 1 AS m FROM hoc_sinh WHERE lop_id = $1`, [lopId])).rows[0].m as number);
    const r = await c.query(
      `INSERT INTO hoc_sinh (truong_id, nam_hoc_id, lop_id, stt, ho_ten, cccd, ngay_sinh, gioi_tinh, dia_chi, doan_vien, cho_o, ghi_chu)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [p.truong.id, nh.id, lopId, stt, d.hoTen, d.cccd, d.ngaySinh, d.gioiTinh, d.diaChi, d.doanVien, d.choO, d.ghiChu]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "hoc_sinh", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: { lop: tenLop, ...d } });
    return d.hoTen;
  });
}

/** Sửa đủ thông tin một học sinh. */
export async function suaChiTietHocSinh(p: PhienTruong, id: string, v: NhapHocSinh, ip?: string | null) {
  kiemTra(ID, id);
  const d = docChiTiet(v);
  const nh = namHoc(p);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT lop_id, stt, ho_ten, cccd, ngay_sinh, gioi_tinh, dia_chi, doan_vien, cho_o, ghi_chu, dang_dung FROM hoc_sinh WHERE id = $1 AND nam_hoc_id = $2 FOR UPDATE`, [id, nh.id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy học sinh.");
    const vt = quyenSua(p, String(cu.lop_id));
    await kiemTraCccdTrung(c, nh.id, [d.cccd], id);
    await c.query(
      `UPDATE hoc_sinh SET ho_ten = $2, stt = $3, cccd = $4, ngay_sinh = $5, gioi_tinh = $6, dia_chi = $7, doan_vien = $8, cho_o = $9, ghi_chu = $10, dang_dung = $11 WHERE id = $1`,
      [id, d.hoTen, d.stt, d.cccd, d.ngaySinh, d.gioiTinh, d.diaChi, d.doanVien, d.choO, d.ghiChu, v.dangDung ?? true]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "hoc_sinh", banGhiId: id, hanhDong: "SUA", cu, moi: { ...d, dangDung: v.dangDung ?? true } });
  });
}

export async function suaHocSinh(p: PhienTruong, id: string, v: { hoTen: string; stt: string; cccd: string; dangDung: boolean }, ip?: string | null) {
  kiemTra(ID, id);
  const d = { ...kiemTra(SUA, v), cccd: canCccd(v.cccd) };
  const nh = namHoc(p);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT lop_id, stt, ho_ten, cccd, dang_dung FROM hoc_sinh WHERE id = $1 AND nam_hoc_id = $2 FOR UPDATE`, [id, nh.id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy học sinh.");
    const vt = quyenSua(p, String(cu.lop_id));
    await kiemTraCccdTrung(c, nh.id, [d.cccd], id);
    await c.query(`UPDATE hoc_sinh SET ho_ten = $2, stt = $3, dang_dung = $4, cccd = $5 WHERE id = $1`, [id, d.hoTen, d.stt === "" ? null : Number(d.stt), d.dangDung, d.cccd]);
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
