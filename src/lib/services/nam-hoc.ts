// Khai báo năm học (G0_FINAL 3.2): năm học, lớp, tuần, đội cờ đỏ, đợt, ngưỡng, tiêu chí.
// Phụ trách thi đua (PT) cấu hình; tiêu chí do PT hoặc Đoàn trường (ĐT) nhập (Q15).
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
import { taoTaiKhoanCoDoTrongGd } from "@/lib/services/tai-khoan";

const XEM: VaiTro[] = ["QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG", "BGH"];
const NGAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ.").refine((s) => !Number.isNaN(Date.parse(s + "T00:00:00Z")), "Ngày không hợp lệ.");
const TEN_NGAN = z.string().trim().min(1, "Vui lòng nhập tên.").max(100, "Tên quá dài.");
/** Số tối đa 2 chữ số thập phân; chấp nhận dấu phẩy. Không tự làm tròn (Q16). */
export const DIEM = z
  .string()
  .trim()
  .transform((s) => s.replace(",", "."))
  .refine((s) => /^-?\d{1,5}(\.\d+)?$/.test(s), "Điểm phải là số.")
  .refine((s) => !/\.\d{3,}$/.test(s), "Chỉ được nhập tối đa 2 chữ số sau dấu phẩy.");

function namHocHienTai(p: PhienTruong) {
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại. Hãy tạo năm học trước.");
  return p.namHoc;
}

async function kiemTraNamHoc(c: PoolClient, namHocId: string) {
  const r = await c.query(`SELECT id FROM nam_hoc WHERE id = $1`, [namHocId]);
  if (!r.rows[0]) throw new LoiNghiepVu("Không tìm thấy năm học.");
}

async function coDiem(c: PoolClient, cot: "nam_hoc_id" | "tuan_id" | "lop_id", id: string) {
  const r = await c.query(`SELECT 1 FROM diem_tuan WHERE ${cot} = $1 LIMIT 1`, [id]);
  return r.rowCount! > 0;
}

// ================= Năm học =================
export type HocKy = { hk1Tu: string; hk1Den: string; hk2Tu: string; hk2Den: string };
export type NamHoc = { id: string; ten: string; tuNgay: string; denNgay: string; hienTai: boolean; cheDoCham: "NHAP_TONG" | "THEO_TIEU_CHI"; hocKy: HocKy | null };

/** Học kỳ mặc định: HK1 = 18 tuần đầu (tính từ Thứ 2 đầu tiên), HK2 = phần còn lại. */
export function hocKyMacDinh(tuNgay: string, denNgay: string): HocKy | null {
  let t2 = thuHaiCuaTuan(tuNgay);
  if (t2 < tuNgay) t2 = congNgay(t2, 7);
  const hk2Tu = congNgay(t2, 126);
  if (hk2Tu > denNgay) return null;
  return { hk1Tu: tuNgay, hk1Den: congNgay(t2, 125), hk2Tu, hk2Den: denNgay };
}

function kiemTraHocKy(tuNgay: string, denNgay: string, v: Partial<HocKy> | undefined): HocKy | null {
  const g = [v?.hk1Tu, v?.hk1Den, v?.hk2Tu, v?.hk2Den].map((x) => (x ?? "").trim());
  if (g.every((x) => !x)) return hocKyMacDinh(tuNgay, denNgay);
  if (g.some((x) => !x)) throw new LoiNghiepVu("Nhập đủ ngày bắt đầu và kết thúc của cả hai học kỳ (hoặc để trống hết để tự chia).");
  const [hk1Tu, hk1Den, hk2Tu, hk2Den] = g.map((x) => kiemTra(NGAY, x));
  if (hk1Tu < tuNgay || hk2Den > denNgay) throw new LoiNghiepVu("Thời gian học kỳ phải nằm trong năm học.");
  if (hk1Tu > hk1Den || hk2Tu > hk2Den) throw new LoiNghiepVu("Ngày bắt đầu học kỳ phải trước ngày kết thúc.");
  if (hk1Den >= hk2Tu) throw new LoiNghiepVu("Học kỳ 2 phải bắt đầu sau khi Học kỳ 1 kết thúc.");
  return { hk1Tu, hk1Den, hk2Tu, hk2Den };
}

export async function danhSachNamHoc(p: PhienTruong): Promise<NamHoc[]> {
  batBuocVaiTro(p, ...XEM);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(`SELECT id, ten, tu_ngay, den_ngay, hien_tai, che_do_cham, hk1_tu, hk1_den, hk2_tu, hk2_den FROM nam_hoc ORDER BY ten`);
    return r.rows.map((x) => ({
      id: String(x.id), ten: x.ten, tuNgay: x.tu_ngay, denNgay: x.den_ngay, hienTai: x.hien_tai, cheDoCham: x.che_do_cham,
      hocKy: x.hk1_tu ? { hk1Tu: x.hk1_tu, hk1Den: x.hk1_den, hk2Tu: x.hk2_tu, hk2Den: x.hk2_den } : null,
    }));
  });
}

const NAM_HOC = z
  .object({
    ten: z.string().trim().regex(/^\d{4}-\d{4}$/, "Tên năm học dạng 2026-2027."),
    tuNgay: NGAY,
    denNgay: NGAY,
    cheDoCham: z.enum(["NHAP_TONG", "THEO_TIEU_CHI"], { error: "Cách chấm không hợp lệ." }),
  })
  .refine((v) => Number(v.ten.slice(5)) === Number(v.ten.slice(0, 4)) + 1, "Năm sau phải lớn hơn năm trước 1 (VD 2026-2027).")
  .refine((v) => v.tuNgay < v.denNgay, "Ngày bắt đầu phải trước ngày kết thúc.");

export async function taoNamHoc(
  p: PhienTruong, v: { ten: string; tuNgay: string; denNgay: string; cheDoCham: string; hienTai?: boolean } & Partial<HocKy>, ip?: string | null,
) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  const d = kiemTra(NAM_HOC, v);
  const hk = kiemTraHocKy(d.tuNgay, d.denNgay, v);
  return giaoDich(nguCanh(p), async (c) => {
    if (v.hienTai) await c.query(`UPDATE nam_hoc SET hien_tai = false WHERE hien_tai`);
    const r = await c.query(
      `INSERT INTO nam_hoc (truong_id, ten, tu_ngay, den_ngay, che_do_cham, hien_tai, hk1_tu, hk1_den, hk2_tu, hk2_den)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [p.truong.id, d.ten, d.tuNgay, d.denNgay, d.cheDoCham, !!v.hienTai, hk?.hk1Tu ?? null, hk?.hk1Den ?? null, hk?.hk2Tu ?? null, hk?.hk2Den ?? null],
    );
    const id = String(r.rows[0].id);
    const tuan = await sinhTuanTrong(c, p.truong.id, id);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nam_hoc", banGhiId: id, hanhDong: "THEM", moi: { ...d, hienTai: !!v.hienTai, soTuanTuSinh: tuan.length } });
    return id;
  });
}

export async function suaNamHoc(p: PhienTruong, id: string, v: { tuNgay: string; denNgay: string; cheDoCham: string } & Partial<HocKy>, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, id);
  const tuNgay = kiemTra(NGAY, v.tuNgay);
  const denNgay = kiemTra(NGAY, v.denNgay);
  const cheDoCham = kiemTra(z.enum(["NHAP_TONG", "THEO_TIEU_CHI"]), v.cheDoCham);
  if (tuNgay >= denNgay) throw new LoiNghiepVu("Ngày bắt đầu phải trước ngày kết thúc.");
  const hk = kiemTraHocKy(tuNgay, denNgay, v);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT tu_ngay, den_ngay, che_do_cham, hk1_tu, hk1_den, hk2_tu, hk2_den FROM nam_hoc WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy năm học.");
    if (cu.che_do_cham !== cheDoCham && (await coDiem(c, "nam_hoc_id", id)))
      throw new LoiNghiepVu("Năm học đã có điểm nên không đổi được cách chấm.");
    await c.query(`UPDATE nam_hoc SET tu_ngay = $2, den_ngay = $3, che_do_cham = $4, hk1_tu = $5, hk1_den = $6, hk2_tu = $7, hk2_den = $8 WHERE id = $1`,
      [id, tuNgay, denNgay, cheDoCham, hk?.hk1Tu ?? null, hk?.hk1Den ?? null, hk?.hk2Tu ?? null, hk?.hk2Den ?? null]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nam_hoc", banGhiId: id, hanhDong: "SUA", cu, moi: { tuNgay, denNgay, cheDoCham, ...hk } });
  });
}

export async function datNamHienTai(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, id);
  await giaoDich(nguCanh(p), async (c) => {
    await kiemTraNamHoc(c, id);
    await c.query(`UPDATE nam_hoc SET hien_tai = false WHERE hien_tai AND id <> $1`, [id]);
    await c.query(`UPDATE nam_hoc SET hien_tai = true WHERE id = $1`, [id]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nam_hoc", banGhiId: id, hanhDong: "SUA", moi: { hienTai: true } });
  });
}

// ================= Lớp =================
export type Lop = { id: string; ten: string; khoi: number | null; siSo: number | null; dangDung: boolean };

export async function danhSachLop(p: PhienTruong, chiDangDung = false): Promise<Lop[]> {
  batBuocVaiTro(p, ...XEM, "CO_DO", "GVCN");
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT id, ten, khoi, si_so, dang_dung FROM lop WHERE nam_hoc_id = $1 ${chiDangDung ? "AND dang_dung" : ""}
        ORDER BY khoi NULLS LAST, length(ten), ten`,
      [nh.id],
    );
    return r.rows.map((x) => ({ id: String(x.id), ten: x.ten, khoi: x.khoi, siSo: x.si_so, dangDung: x.dang_dung }));
  });
}

/** Đoán khối từ tên lớp: "10A1" -> 10. */
export function doanKhoi(ten: string): number | null {
  const m = ten.match(/^(\d{1,2})/);
  const k = m ? Number(m[1]) : NaN;
  return k >= 1 && k <= 12 ? k : null;
}

/** Tạo nhiều lớp một lần: mỗi dòng một tên lớp (có thể kèm sĩ số: "10A1;42" hoặc "10A1 42"). */
/** Thêm một lớp, nhập đủ: tên, khối, sĩ số. Trả về id lớp. */
export async function taoLop(p: PhienTruong, v: { ten: string; khoi: string; siSo: string }, ip?: string | null): Promise<string> {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  const nh = namHocHienTai(p);
  const ten = kiemTra(z.string().trim().min(1, "Chưa nhập tên lớp.").max(30, "Tên lớp quá dài.").regex(/^\S+$/, "Tên lớp không có khoảng trắng (vd 10A1)."), v.ten).toUpperCase();
  const khoi = kiemTra(z.coerce.number({ error: "Chưa chọn khối." }).int().min(1, "Chưa chọn khối.").max(12, "Khối không hợp lệ."), v.khoi);
  const siSo = kiemTra(z.coerce.number({ error: "Chưa nhập sĩ số." }).int("Sĩ số phải là số nguyên.").min(1, "Chưa nhập sĩ số.").max(200, "Sĩ số không hợp lệ."), v.siSo);
  const k = doanKhoi(ten);
  if (k && k !== khoi) throw new LoiNghiepVu(`Lớp ${ten} không thuộc khối ${khoi}.`);
  return giaoDich(nguCanh(p), async (c) => {
    try {
      const r = await c.query(`INSERT INTO lop (truong_id, nam_hoc_id, ten, khoi, si_so) VALUES ($1,$2,$3,$4,$5) RETURNING id`, [p.truong.id, nh.id, ten, khoi, siSo]);
      const id = String(r.rows[0].id);
      await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "lop", banGhiId: id, hanhDong: "THEM", moi: { ten, khoi, siSo } });
      return id;
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new LoiNghiepVu(`Lớp "${ten}" đã có trong năm học.`);
      throw e;
    }
  });
}

export async function taoNhieuLop(p: PhienTruong, vanBan: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  const nh = namHocHienTai(p);
  const dong = vanBan.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (dong.length === 0) throw new LoiNghiepVu("Vui lòng nhập ít nhất một tên lớp.");
  if (dong.length > 200) throw new LoiNghiepVu("Tối đa 200 lớp mỗi lần.");
  const lop = dong.map((d, i) => {
    const m = d.match(/^(.+?)(?:[;,\t ]+(\d{1,3}))?$/)!;
    const ten = m[1].trim();
    if (ten.length > 30) throw new LoiNghiepVu(`Dòng ${i + 1}: tên lớp quá dài.`);
    return { ten, siSo: m[2] ? Number(m[2]) : null, khoi: doanKhoi(ten) };
  });
  const trung = lop.find((l, i) => lop.findIndex((x) => x.ten.toLowerCase() === l.ten.toLowerCase()) !== i);
  if (trung) throw new LoiNghiepVu(`Tên lớp "${trung.ten}" bị lặp trong danh sách.`);
  return giaoDich(nguCanh(p), async (c) => {
    for (const l of lop) {
      try {
        await c.query(`SAVEPOINT l`);
        const r = await c.query(
          `INSERT INTO lop (truong_id, nam_hoc_id, ten, khoi, si_so) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
          [p.truong.id, nh.id, l.ten, l.khoi, l.siSo],
        );
        await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "lop", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: l });
      } catch (e) {
        if ((e as { code?: string }).code === "23505") throw new LoiNghiepVu(`Lớp "${l.ten}" đã có trong năm học.`);
        throw e;
      }
    }
    return lop.length;
  });
}

export async function suaLop(p: PhienTruong, id: string, v: { ten: string; siSo: string; dangDung: boolean }, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, id);
  const ten = kiemTra(z.string().trim().min(1, "Vui lòng nhập tên lớp.").max(30, "Tên lớp quá dài."), v.ten);
  const siSo = v.siSo.trim() === "" ? null : kiemTra(z.coerce.number().int("Sĩ số phải là số nguyên.").min(0).max(200, "Sĩ số không hợp lệ."), v.siSo);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT ten, si_so, dang_dung FROM lop WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy lớp.");
    await c.query(`UPDATE lop SET ten = $2, khoi = $3, si_so = $4, dang_dung = $5 WHERE id = $1`, [id, ten, doanKhoi(ten), siSo, v.dangDung]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "lop", banGhiId: id, hanhDong: "SUA", cu, moi: { ten, siSo, dangDung: v.dangDung } });
  });
}

// ================= Tuần =================
export type Tuan = { id: string; soTuan: number; ten: string; tuNgay: string; denNgay: string; trangThai: "MO" | "DA_CHOT"; daHuy: boolean; tenDot: string | null };

export async function danhSachTuan(p: PhienTruong, coTuanHuy = false): Promise<Tuan[]> {
  batBuocVaiTro(p, ...XEM, "CO_DO", "GVCN");
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT t.id, t.so_tuan, t.ten, t.tu_ngay, t.den_ngay, t.trang_thai, t.da_huy,
              (SELECT string_agg(d.ten, ', ' ORDER BY d.id) FROM dot_tuan dt JOIN dot_thi_dua d ON d.id = dt.dot_id AND NOT d.da_huy
                WHERE dt.tuan_id = t.id) AS ten_dot
         FROM tuan t
        WHERE t.nam_hoc_id = $1 ${coTuanHuy ? "" : "AND NOT t.da_huy"} ORDER BY t.tu_ngay, t.id`,
      [nh.id],
    );
    return r.rows.map((x) => ({
      id: String(x.id), soTuan: x.so_tuan, ten: x.ten, tuNgay: x.tu_ngay, denNgay: x.den_ngay,
      trangThai: x.trang_thai, daHuy: x.da_huy, tenDot: x.ten_dot,
    }));
  });
}

function congNgay(ngay: string, n: number): string {
  const d = new Date(ngay + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Thứ Hai của tuần chứa ngày đã cho. */
export function thuHaiCuaTuan(ngay: string): string {
  const d = new Date(ngay + "T00:00:00Z");
  const thu = (d.getUTCDay() + 6) % 7; // 0 = Thứ Hai
  return congNgay(ngay, -thu);
}

/** Tự sinh tuần Thứ Hai–Chủ nhật từ sau tuần cuối cùng đã có (hoặc từ ngày bắt đầu năm học) đến ngày kết thúc năm học. */
/** Các tuần Thứ Hai → Chủ nhật của năm học: tuần 1 bắt đầu Thứ Hai đầu tiên kể từ ngày bắt đầu năm học,
 *  tuần cuối là tuần có Thứ Hai không quá ngày kết thúc năm học. */
export function tuanTuDong(tuNgay: string, denNgay: string, tuSau?: string): { tuNgay: string; denNgay: string }[] {
  let bd = thuHaiCuaTuan(tuNgay);
  if (bd < tuNgay) bd = congNgay(bd, 7);
  if (tuSau) while (bd <= tuSau) bd = congNgay(bd, 7);
  const kq: { tuNgay: string; denNgay: string }[] = [];
  while (bd <= denNgay && kq.length < 60) {
    kq.push({ tuNgay: bd, denNgay: congNgay(bd, 6) });
    bd = congNgay(bd, 7);
  }
  return kq;
}

/** Sinh các tuần còn thiếu (sau tuần cuối hiện có) đến hết năm học. Dùng chung khi tạo năm học. */
export async function sinhTuanTrong(c: PoolClient, truongId: string, namHocId: string) {
  const n = (await c.query(`SELECT tu_ngay, den_ngay FROM nam_hoc WHERE id = $1`, [namHocId])).rows[0];
  const cuoi = (await c.query(
    `SELECT max(den_ngay) AS den, coalesce(max(so_tuan), 0) AS so FROM tuan WHERE nam_hoc_id = $1 AND NOT da_huy`, [namHocId],
  )).rows[0];
  let so = Number(cuoi.so);
  const ds = tuanTuDong(n.tu_ngay, n.den_ngay, cuoi.den ?? undefined).slice(0, 60 - so);
  for (const t of ds) {
    so++;
    await c.query(`INSERT INTO tuan (truong_id, nam_hoc_id, so_tuan, ten, tu_ngay, den_ngay) VALUES ($1,$2,$3,$4,$5,$6)`,
      [truongId, namHocId, so, `Tuần ${so}`, t.tuNgay, t.denNgay]);
  }
  return ds;
}

export async function sinhTuan(p: PhienTruong, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const ds = await sinhTuanTrong(c, p.truong.id, nh.id);
    if (ds.length) await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "tuan", banGhiId: nh.id, hanhDong: "THEM", moi: { soTuan: ds.length, tu: ds[0].tuNgay, den: ds.at(-1)!.denNgay } });
    return ds.length;
  });
}
export async function themTuan(p: PhienTruong, v: { soTuan: string; tuNgay: string; denNgay: string }, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  const nh = namHocHienTai(p);
  const so = kiemTra(z.coerce.number().int().min(1, "Số tuần từ 1 đến 60.").max(60, "Số tuần từ 1 đến 60."), v.soTuan);
  const tuNgay = kiemTra(NGAY, v.tuNgay);
  const denNgay = kiemTra(NGAY, v.denNgay);
  if (tuNgay > denNgay) throw new LoiNghiepVu("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `INSERT INTO tuan (truong_id, nam_hoc_id, so_tuan, ten, tu_ngay, den_ngay) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [p.truong.id, nh.id, so, `Tuần ${so}`, tuNgay, denNgay],
    );
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "tuan", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: { so, tuNgay, denNgay } });
    return String(r.rows[0].id);
  });
}

export async function suaTuan(p: PhienTruong, id: string, v: { tuNgay: string; denNgay: string }, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, id);
  const tuNgay = kiemTra(NGAY, v.tuNgay);
  const denNgay = kiemTra(NGAY, v.denNgay);
  if (tuNgay > denNgay) throw new LoiNghiepVu("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT tu_ngay, den_ngay, trang_thai, da_huy FROM tuan WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy tuần.");
    if (cu.trang_thai === "DA_CHOT") throw new LoiNghiepVu("Tuần đã chốt, không sửa được.");
    await c.query(`UPDATE tuan SET tu_ngay = $2, den_ngay = $3 WHERE id = $1`, [id, tuNgay, denNgay]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "tuan", banGhiId: id, hanhDong: "SUA", cu: { tuNgay: cu.tu_ngay, denNgay: cu.den_ngay }, moi: { tuNgay, denNgay } });
  });
}

/** Hủy tuần (không xóa). Tuần đã có điểm hoặc đã chốt hoặc thuộc đợt thì không hủy. */
export async function huyTuan(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, id);
  await giaoDich(nguCanh(p), async (c) => {
    const t = (await c.query(`SELECT trang_thai, da_huy FROM tuan WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!t || t.da_huy) throw new LoiNghiepVu("Không tìm thấy tuần.");
    if (t.trang_thai === "DA_CHOT") throw new LoiNghiepVu("Tuần đã chốt, không hủy được.");
    if (await coDiem(c, "tuan_id", id)) throw new LoiNghiepVu("Tuần đã có điểm, không hủy được.");
    const dot = (await c.query(
      `SELECT string_agg(d.ten, ', ') AS ten FROM dot_tuan dt JOIN dot_thi_dua d ON d.id = dt.dot_id WHERE dt.tuan_id = $1`, [id])).rows[0];
    if (dot?.ten) throw new LoiNghiepVu(`Tuần đang thuộc ${dot.ten}; hãy bỏ tuần khỏi đợt trước.`);
    await c.query(`UPDATE tuan SET da_huy = true WHERE id = $1`, [id]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "tuan", banGhiId: id, hanhDong: "HUY" });
  });
}

// ================= Đợt thi đua =================
export type Dot = { id: string; ten: string; trangThai: "MO" | "DA_CHOT"; tuanIds: string[] };

export async function danhSachDot(p: PhienTruong): Promise<Dot[]> {
  batBuocVaiTro(p, ...XEM, "CO_DO", "GVCN");
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT d.id, d.ten, d.trang_thai, coalesce(array_agg(dt.tuan_id ORDER BY t.tu_ngay) FILTER (WHERE dt.tuan_id IS NOT NULL), '{}') AS tuan
         FROM dot_thi_dua d LEFT JOIN dot_tuan dt ON dt.dot_id = d.id LEFT JOIN tuan t ON t.id = dt.tuan_id
        WHERE d.nam_hoc_id = $1 AND NOT d.da_huy GROUP BY d.id ORDER BY min(t.tu_ngay) NULLS LAST, d.id`,
      [nh.id],
    );
    return r.rows.map((x) => ({ id: String(x.id), ten: x.ten, trangThai: x.trang_thai, tuanIds: x.tuan.map(String) }));
  });
}

/** Tạo hoặc sửa đợt: tên + danh sách tuần. Các đợt được dùng chung tuần (Đợt 1 = tuần 1–10, Đợt 2 = tuần 1–20). */
export async function luuDot(p: PhienTruong, v: { id?: string | null; ten: string; tuanIds: string[] }, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  const nh = namHocHienTai(p);
  const ten = kiemTra(TEN_NGAN, v.ten);
  const tuanIds = [...new Set(v.tuanIds)].map((t) => kiemTra(ID, t));
  return giaoDich(nguCanh(p), async (c) => {
    let id = v.id ? kiemTra(ID, v.id) : null;
    let cuTuan: string[] = [];
    if (id) {
      const d = (await c.query(`SELECT trang_thai FROM dot_thi_dua WHERE id = $1 AND NOT da_huy FOR UPDATE`, [id])).rows[0];
      if (!d) throw new LoiNghiepVu("Không tìm thấy đợt.");
      if (d.trang_thai === "DA_CHOT") throw new LoiNghiepVu("Đợt đã chốt, không sửa được.");
      await c.query(`UPDATE dot_thi_dua SET ten = $2 WHERE id = $1`, [id, ten]);
      cuTuan = (await c.query(`SELECT tuan_id FROM dot_tuan WHERE dot_id = $1`, [id])).rows.map((x) => String(x.tuan_id));
      const bo = cuTuan.filter((t) => !tuanIds.includes(t));
      if (bo.length) await c.query(`DELETE FROM dot_tuan WHERE dot_id = $1 AND tuan_id = ANY($2::bigint[])`, [id, bo]);
    } else {
      id = String((await c.query(
        `INSERT INTO dot_thi_dua (truong_id, nam_hoc_id, ten) VALUES ($1,$2,$3) RETURNING id`, [p.truong.id, nh.id, ten],
      )).rows[0].id);
    }
    for (const t of tuanIds.filter((t) => !cuTuan.includes(t))) {
      const tt = (await c.query(`SELECT 1 FROM tuan WHERE id = $1 AND nam_hoc_id = $2 AND NOT da_huy`, [t, nh.id])).rows[0];
      if (!tt) throw new LoiNghiepVu("Tuần không thuộc năm học hiện tại.");
      await c.query(`INSERT INTO dot_tuan (truong_id, nam_hoc_id, dot_id, tuan_id) VALUES ($1,$2,$3,$4)`, [p.truong.id, nh.id, id, t]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "dot_thi_dua", banGhiId: id, hanhDong: v.id ? "SUA" : "THEM", moi: { ten, tuanIds } });
    return id;
  });
}

/** Hủy đợt chưa chốt: đánh dấu hủy và bỏ các tuần khỏi đợt. */
export async function huyDot(p: PhienTruong, id: string, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, id);
  await giaoDich(nguCanh(p), async (c) => {
    const d = (await c.query(`SELECT ten, trang_thai FROM dot_thi_dua WHERE id = $1 AND NOT da_huy FOR UPDATE`, [id])).rows[0];
    if (!d) throw new LoiNghiepVu("Không tìm thấy đợt.");
    if (d.trang_thai === "DA_CHOT") throw new LoiNghiepVu("Đợt đã chốt, không hủy được.");
    const tuan = (await c.query(`DELETE FROM dot_tuan WHERE dot_id = $1 RETURNING tuan_id`, [id])).rows.map((x) => String(x.tuan_id));
    await c.query(`UPDATE dot_thi_dua SET da_huy = true WHERE id = $1`, [id]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "dot_thi_dua", banGhiId: id, hanhDong: "HUY", cu: { ten: d.ten, tuanIds: tuan } });
  });
}

// ================= Đội cờ đỏ =================
export type CoDo = { id: string; lopId: string; tenLop: string; hoTen: string; nguoiDungId: string | null; tenDangNhap: string | null; dangDung: boolean };

export async function danhSachCoDo(p: PhienTruong): Promise<CoDo[]> {
  batBuocVaiTro(p, ...XEM);
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT c.id, c.lop_id, l.ten AS ten_lop, c.ho_ten, c.nguoi_dung_id, n.ten_dang_nhap, c.dang_dung
         FROM co_do c JOIN lop l ON l.id = c.lop_id LEFT JOIN nguoi_dung n ON n.id = c.nguoi_dung_id
        WHERE c.nam_hoc_id = $1 ORDER BY l.khoi NULLS LAST, length(l.ten), l.ten, c.ho_ten`,
      [nh.id],
    );
    const thuTu = new Map<string, string>();
    for (const x of r.rows) if (!thuTu.has(String(x.lop_id))) thuTu.set(String(x.lop_id), String(thuTu.size).padStart(5, "0"));
    return xepTheoTen(r.rows, (x) => x.ho_ten, (x) => thuTu.get(String(x.lop_id))!).map((x) => ({
      id: String(x.id), lopId: String(x.lop_id), tenLop: x.ten_lop, hoTen: x.ho_ten,
      nguoiDungId: x.nguoi_dung_id ? String(x.nguoi_dung_id) : null, tenDangNhap: x.ten_dang_nhap, dangDung: x.dang_dung,
    }));
  });
}

/** Tài khoản có vai trò Cờ đỏ (để gắn với thành viên đội cờ đỏ). */
export async function taiKhoanCoDo(p: PhienTruong) {
  batBuocVaiTro(p, ...XEM);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT n.id, n.ten_dang_nhap, n.ho_ten FROM nguoi_dung n
        WHERE n.kich_hoat AND EXISTS (SELECT 1 FROM vai_tro_nguoi_dung v WHERE v.nguoi_dung_id = n.id AND v.vai_tro = 'CO_DO' AND v.thu_hoi_luc IS NULL)
        ORDER BY n.ho_ten`,
    );
    return xepTheoTen(r.rows, (x) => x.ho_ten).map((x) => ({ id: String(x.id), tenDangNhap: x.ten_dang_nhap as string, hoTen: x.ho_ten as string }));
  });
}

/** Lớp đã có danh sách học sinh thì họ tên cờ đỏ phải là một học sinh trong danh sách đó (tránh nhập sai lệch). */
async function kiemTraTenTrongLop(c: PoolClient, lopId: string, hoTen: string) {
  const r = await c.query(
    `SELECT count(*)::int AS tong, count(*) FILTER (WHERE lower(ho_ten) = lower($2))::int AS khop FROM hoc_sinh WHERE lop_id = $1 AND dang_dung`,
    [lopId, hoTen]);
  if (r.rows[0].tong > 0 && r.rows[0].khop === 0) throw new LoiNghiepVu(`“${hoTen}” không có trong danh sách học sinh của lớp. Hãy chọn trong danh sách.`);
}

async function kiemTraTaiKhoanCoDo(c: PoolClient, nguoiDungId: string) {
  const r = await c.query(
    `SELECT 1 FROM vai_tro_nguoi_dung WHERE nguoi_dung_id = $1 AND vai_tro = 'CO_DO' AND thu_hoi_luc IS NULL`, [nguoiDungId],
  );
  if (!r.rowCount) throw new LoiNghiepVu("Tài khoản được chọn không có vai trò Cờ đỏ.");
}

export async function themCoDo(
  p: PhienTruong,
  v: { lopId: string; hoTen: string; nguoiDungId?: string | null; taoMoi?: { tenDangNhap: string; matKhau: string } | null },
  ip?: string | null,
): Promise<{ id: string; tenDangNhap: string | null }> {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  const nh = namHocHienTai(p);
  const lopId = kiemTra(ID, v.lopId);
  const hoTen = kiemTra(HO_TEN, v.hoTen);
  const nd = v.nguoiDungId ? kiemTra(ID, v.nguoiDungId) : null;
  return giaoDich(nguCanh(p), async (c) => {
    const l = (await c.query(`SELECT 1 FROM lop WHERE id = $1 AND nam_hoc_id = $2`, [lopId, nh.id])).rows[0];
    if (!l) throw new LoiNghiepVu("Không tìm thấy lớp trong năm học hiện tại.");
    await kiemTraTenTrongLop(c, lopId, hoTen);
    let ndId = nd, tenDangNhap: string | null = null;
    if (v.taoMoi) {
      const tk = await taoTaiKhoanCoDoTrongGd(c, p, { tenDangNhap: v.taoMoi.tenDangNhap, hoTen, matKhau: v.taoMoi.matKhau });
      ndId = tk.id; tenDangNhap = tk.tenDangNhap;
      // Gắn tài khoản với học sinh cùng tên trong lớp (nếu đúng một người và người đó chưa có tài khoản).
      await c.query(
        `UPDATE hoc_sinh SET nguoi_dung_id = $3 WHERE id = (SELECT min(id) FROM hoc_sinh WHERE lop_id = $1 AND lower(ho_ten) = lower($2) AND dang_dung
                                                             HAVING count(*) = 1) AND nguoi_dung_id IS NULL`, [lopId, hoTen, tk.id]);
      await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nguoi_dung", banGhiId: tk.id, hanhDong: "THEM", moi: { tenDangNhap, hoTen, vaiTro: ["CO_DO"] } });
    } else if (nd) await kiemTraTaiKhoanCoDo(c, nd);
    try {
      const r = await c.query(
        `INSERT INTO co_do (truong_id, nam_hoc_id, lop_id, ho_ten, nguoi_dung_id) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [p.truong.id, nh.id, lopId, hoTen, ndId],
      );
      await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "co_do", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: { lopId, hoTen, nguoiDungId: ndId } });
      return { id: String(r.rows[0].id), tenDangNhap };
    } catch (e) {
      if ((e as { constraint?: string }).constraint === "co_do_nd_lop_uq") throw new LoiNghiepVu("Tài khoản này đã là cờ đỏ của lớp.");
      throw e;
    }
  });
}

export async function suaCoDo(p: PhienTruong, id: string, v: { hoTen: string; nguoiDungId?: string | null; dangDung: boolean }, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  kiemTra(ID, id);
  const hoTen = kiemTra(HO_TEN, v.hoTen);
  const nd = v.nguoiDungId ? kiemTra(ID, v.nguoiDungId) : null;
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT ho_ten, nguoi_dung_id, dang_dung, lop_id FROM co_do WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy cờ đỏ.");
    if (cu.ho_ten !== hoTen) await kiemTraTenTrongLop(c, String(cu.lop_id), hoTen);
    if (nd) await kiemTraTaiKhoanCoDo(c, nd);
    await c.query(`UPDATE co_do SET ho_ten = $2, nguoi_dung_id = $3, dang_dung = $4 WHERE id = $1`, [id, hoTen, nd, v.dangDung]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "co_do", banGhiId: id, hanhDong: "SUA", cu, moi: { hoTen, nguoiDungId: nd, dangDung: v.dangDung } });
  });
}

// ================= Ngưỡng cảnh báo =================
export type Nguong = { toiThieu: string | null; toiDa: string | null };

export async function layNguong(p: PhienTruong): Promise<Record<"NHAP_TONG" | "THEO_TIEU_CHI", Nguong>> {
  batBuocVaiTro(p, ...XEM, "CO_DO");
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(`SELECT che_do_cham, toi_thieu::text, toi_da::text FROM nguong_diem WHERE nam_hoc_id = $1`, [nh.id]);
    const kq = { NHAP_TONG: { toiThieu: null, toiDa: null }, THEO_TIEU_CHI: { toiThieu: null, toiDa: null } } as Record<"NHAP_TONG" | "THEO_TIEU_CHI", Nguong>;
    for (const x of r.rows) kq[x.che_do_cham as "NHAP_TONG"] = { toiThieu: x.toi_thieu, toiDa: x.toi_da };
    return kq;
  });
}

/** Đặt ngưỡng (để trống = không cảnh báo phía đó). Chỉ cảnh báo khi nhập điểm, không chặn (Q3). */
export async function luuNguong(p: PhienTruong, v: { cheDoCham: string; toiThieu: string; toiDa: string }, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH");
  const nh = namHocHienTai(p);
  const cheDo = kiemTra(z.enum(["NHAP_TONG", "THEO_TIEU_CHI"]), v.cheDoCham);
  const tt = v.toiThieu.trim() === "" ? null : kiemTra(DIEM, v.toiThieu);
  const td = v.toiDa.trim() === "" ? null : kiemTra(DIEM, v.toiDa);
  if (tt !== null && td !== null && Number(tt) > Number(td)) throw new LoiNghiepVu("Ngưỡng tối thiểu phải nhỏ hơn hoặc bằng tối đa.");
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT toi_thieu::text, toi_da::text FROM nguong_diem WHERE nam_hoc_id = $1 AND che_do_cham = $2 FOR UPDATE`, [nh.id, cheDo])).rows[0];
    if (cu) {
      await c.query(`UPDATE nguong_diem SET toi_thieu = $3, toi_da = $4, sua_boi_id = $5, sua_luc = now() WHERE nam_hoc_id = $1 AND che_do_cham = $2`,
        [nh.id, cheDo, tt, td, p.nguoiDung.id]);
    } else {
      await c.query(`INSERT INTO nguong_diem (truong_id, nam_hoc_id, che_do_cham, toi_thieu, toi_da, sua_boi_id) VALUES ($1,$2,$3,$4,$5,$6)`,
        [p.truong.id, nh.id, cheDo, tt, td, p.nguoiDung.id]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "nguong_diem", banGhiId: nh.id, hanhDong: cu ? "SUA" : "THEM", cu, moi: { cheDo, toiThieu: tt, toiDa: td } });
  });
}

// ================= Tiêu chí (Q15) =================
export type PhanBarem = "NEN_NEP" | "HOC_TAP";
export const TEN_PHAN: Record<PhanBarem, string> = { NEN_NEP: "Nền nếp", HOC_TAP: "Học tập" };
export type TieuChi = { id: string; phan: PhanBarem; stt: number; ten: string; noiDung: string | null; diem: string; ghiChu: string | null; dangDung: boolean };

export async function danhSachTieuChi(p: PhienTruong, chiDangDung = false): Promise<TieuChi[]> {
  batBuocVaiTro(p, ...XEM, "CO_DO", "GVCN", "CAN_BO_LOP");
  const nh = namHocHienTai(p);
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT id, phan, stt, ten, noi_dung, diem::text, ghi_chu, dang_dung FROM tieu_chi WHERE nam_hoc_id = $1 ${chiDangDung ? "AND dang_dung" : ""}
        ORDER BY dang_dung DESC, phan DESC, stt, id`,
      [nh.id],
    );
    return r.rows.map((x) => ({ id: String(x.id), phan: x.phan, stt: x.stt, ten: x.ten, noiDung: x.noi_dung, diem: x.diem, ghiChu: x.ghi_chu, dangDung: x.dang_dung }));
  });
}

const PHAN = z.enum(["NEN_NEP", "HOC_TAP"], { error: "Phần barem không hợp lệ." });
const TIEU_CHI = z.object({
  phan: PHAN.default("NEN_NEP"),
  stt: z.coerce.number({ error: "STT phải là số." }).int("STT phải là số nguyên.").min(1, "STT từ 1 trở lên.").max(9999, "STT quá lớn."),
  ten: z.string().trim().min(1, "Vui lòng nhập tên tiêu chí.").max(300, "Tên tiêu chí quá dài."),
  noiDung: z.string().trim().max(3000, "Nội dung quá dài."),
  diem: DIEM.refine((s) => Number(s) !== 0, "Điểm phải khác 0 (âm là trừ điểm, dương là cộng điểm)."),
  ghiChu: z.string().trim().max(1000, "Ghi chú quá dài."),
});

export async function luuTieuChi(
  p: PhienTruong,
  v: { id?: string | null; phan?: string; stt: string; ten: string; noiDung: string; diem: string; ghiChu: string },
  ip?: string | null,
) {
  const vt = batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG");
  const nh = namHocHienTai(p);
  const d = kiemTra(TIEU_CHI, v);
  return giaoDich(nguCanh(p), async (c) => {
    try {
      if (v.id) {
        const id = kiemTra(ID, v.id);
        const cu = (await c.query(`SELECT phan, stt, ten, noi_dung, diem::text, ghi_chu FROM tieu_chi WHERE id = $1 FOR UPDATE`, [id])).rows[0];
        if (!cu) throw new LoiNghiepVu("Không tìm thấy tiêu chí.");
        await c.query(`UPDATE tieu_chi SET phan = $7, stt = $2, ten = $3, noi_dung = $4, diem = $5, ghi_chu = $6, sua_luc = now() WHERE id = $1`,
          [id, d.stt, d.ten, d.noiDung || null, d.diem, d.ghiChu || null, d.phan]);
        await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "tieu_chi", banGhiId: id, hanhDong: "SUA", cu, moi: d });
        return id;
      }
      const r = await c.query(
        `INSERT INTO tieu_chi (truong_id, nam_hoc_id, stt, ten, noi_dung, diem, ghi_chu, phan) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [p.truong.id, nh.id, d.stt, d.ten, d.noiDung || null, d.diem, d.ghiChu || null, d.phan],
      );
      await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "tieu_chi", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: d });
      return String(r.rows[0].id);
    } catch (e) {
      if ((e as { constraint?: string }).constraint === "tieu_chi_stt_uq") throw new LoiNghiepVu(`STT ${d.stt} đã có tiêu chí khác.`);
      throw e;
    }
  });
}

/** Ngừng dùng / dùng lại tiêu chí (không xóa, vì có thể đã dùng để chấm). */
export async function datDungTieuChi(p: PhienTruong, id: string, dangDung: boolean, ip?: string | null) {
  const vt = batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG");
  kiemTra(ID, id);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT stt FROM tieu_chi WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Không tìm thấy tiêu chí.");
    try {
      await c.query(`UPDATE tieu_chi SET dang_dung = $2, sua_luc = now() WHERE id = $1`, [id, dangDung]);
    } catch (e) {
      if ((e as { constraint?: string }).constraint === "tieu_chi_stt_uq") throw new LoiNghiepVu(`STT ${cu.stt} đang được tiêu chí khác dùng; hãy đổi STT trước.`);
      throw e;
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "tieu_chi", banGhiId: id, hanhDong: "SUA", moi: { dangDung } });
  });
}

/** Nhập nhiều tiêu chí một lần (dán từ Excel): mỗi dòng "STT | Tên | Nội dung | Điểm | Ghi chú", cách nhau bằng Tab. */
export async function nhapNhieuTieuChi(p: PhienTruong, vanBan: string, ip?: string | null, phan = "NEN_NEP") {
  batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG");
  const dong = vanBan.split(/\r?\n/).filter((s) => s.trim());
  if (!dong.length) throw new LoiNghiepVu("Chưa có dòng nào.");
  const ds = dong.map((d, i) => {
    const o = d.split("\t");
    if (o.length < 4) throw new LoiNghiepVu(`Dòng ${i + 1}: cần ít nhất 4 cột (STT, Tên, Nội dung, Điểm), cách nhau bằng Tab.`);
    const r = TIEU_CHI.safeParse({ phan, stt: o[0], ten: o[1] ?? "", noiDung: o[2] ?? "", diem: o[3] ?? "", ghiChu: o[4] ?? "" });
    if (!r.success) throw new LoiNghiepVu(`Dòng ${i + 1}: ${r.error.issues[0]?.message}`);
    return r.data;
  });
  // Ghi tất cả hoặc không ghi gì
  const nh = namHocHienTai(p);
  const vt = batBuocVaiTro(p, "PHU_TRACH", "DOAN_TRUONG");
  await giaoDich(nguCanh(p), async (c) => {
    for (const [i, d] of ds.entries()) {
      try {
        await c.query(`SAVEPOINT tc`);
        const r = await c.query(
          `INSERT INTO tieu_chi (truong_id, nam_hoc_id, stt, ten, noi_dung, diem, ghi_chu, phan) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
          [p.truong.id, nh.id, d.stt, d.ten, d.noiDung || null, d.diem, d.ghiChu || null, d.phan],
        );
        await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "tieu_chi", banGhiId: String(r.rows[0].id), hanhDong: "THEM", moi: d });
      } catch (e) {
        if ((e as { constraint?: string }).constraint === "tieu_chi_stt_uq") throw new LoiNghiepVu(`Dòng ${i + 1}: STT ${d.stt} đã có tiêu chí khác.`);
        throw e;
      }
    }
  });
  return ds.length;
}
