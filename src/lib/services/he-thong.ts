// Chức năng của Quản trị hệ thống (QTHT): danh sách trường, tài khoản Quản trị trường (QTT).
// QTHT không đọc được dữ liệu nghiệp vụ của trường (RLS chỉ cho chế độ HE_THONG thấy bảng tài khoản).
import { z } from "zod";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { bamMatKhau, taoMatKhauTam } from "@/lib/auth/mat-khau";
import { ghiLichSu, ghiNhatKyHeThong } from "@/lib/services/nhat-ky";
import type { PhienQtht } from "@/lib/services/xac-thuc";
import { TEN_DANG_NHAP, kiemTra } from "@/lib/services/kiem-tra";
import { ganTienTo } from "@/lib/services/tai-khoan";

const MA_TRUONG = z.string().trim().regex(/^[A-Za-z0-9_-]{2,30}$/, "Mã trường chỉ gồm chữ không dấu, số, gạch nối; 2–30 ký tự.");
const TEN = z.string().trim().min(1, "Vui lòng nhập tên.").max(200, "Tên quá dài.");

export type TruongTomTat = {
  id: string; ma: string; ten: string; trangThai: "HOAT_DONG" | "TAM_KHOA" | "NGUNG_HOAT_DONG";
  laGiaLap: boolean; taoLuc: Date;
};

export async function danhSachTruong(p: PhienQtht): Promise<TruongTomTat[]> {
  return giaoDich({ cheDo: "HE_THONG", qthtId: p.qtht.id }, async (c) => {
    const r = await c.query(`SELECT id, ma, ten, trang_thai, la_gia_lap, tao_luc FROM truong ORDER BY ma`);
    return r.rows.map((x) => ({ id: String(x.id), ma: x.ma, ten: x.ten, trangThai: x.trang_thai, laGiaLap: x.la_gia_lap, taoLuc: x.tao_luc }));
  });
}

export async function taoTruong(p: PhienQtht, v: { ma: string; ten: string; laGiaLap: boolean }, ip?: string | null) {
  const ma = kiemTra(MA_TRUONG, v.ma);
  const ten = kiemTra(TEN, v.ten);
  return giaoDich({ cheDo: "HE_THONG", qthtId: p.qtht.id }, async (c) => {
    const r = await c.query(`INSERT INTO truong (ma, ten, la_gia_lap) VALUES ($1,$2,$3) RETURNING id`, [ma, ten, !!v.laGiaLap]);
    const id = String(r.rows[0].id);
    await ghiNhatKyHeThong(c, { qthtId: p.qtht.id, truongId: id, hanhDong: "TAO_TRUONG", chiTiet: { ma, ten, laGiaLap: !!v.laGiaLap }, ip });
    return id;
  });
}

export async function suaTruong(
  p: PhienQtht,
  truongId: string,
  v: { ten?: string; trangThai?: TruongTomTat["trangThai"] },
  ip?: string | null,
) {
  const ten = v.ten !== undefined ? kiemTra(TEN, v.ten) : undefined;
  const trangThai = v.trangThai !== undefined ? kiemTra(z.enum(["HOAT_DONG", "TAM_KHOA", "NGUNG_HOAT_DONG"]), v.trangThai) : undefined;
  await giaoDich({ cheDo: "HE_THONG", qthtId: p.qtht.id }, async (c) => {
    const cu = await c.query(`SELECT ten, trang_thai FROM truong WHERE id = $1 FOR UPDATE`, [truongId]);
    if (!cu.rows[0]) throw new LoiNghiepVu("Không tìm thấy trường.");
    await c.query(
      `UPDATE truong SET ten = coalesce($2, ten), trang_thai = coalesce($3, trang_thai), sua_luc = now() WHERE id = $1`,
      [truongId, ten ?? null, trangThai ?? null],
    );
    await ghiNhatKyHeThong(c, {
      qthtId: p.qtht.id, truongId, hanhDong: "SUA_TRUONG", ip,
      chiTiet: { cu: cu.rows[0], moi: { ten, trang_thai: trangThai } },
    });
  });
}

export type TaiKhoanQtt = { id: string; tenDangNhap: string; hoTen: string; kichHoat: boolean; phaiDoiMk: boolean };

async function layTruongHoatDong(c: import("pg").PoolClient, truongId: string) {
  const t = await c.query(`SELECT id, ma, trang_thai FROM truong WHERE id = $1`, [truongId]);
  if (!t.rows[0]) throw new LoiNghiepVu("Không tìm thấy trường.");
  return t.rows[0] as { id: string; ma: string; trang_thai: string };
}

export async function danhSachQtt(p: PhienQtht, truongId: string): Promise<TaiKhoanQtt[]> {
  return giaoDich({ cheDo: "HE_THONG", qthtId: p.qtht.id, truongId }, async (c) => {
    const r = await c.query(
      `SELECT n.id, n.ten_dang_nhap, n.ho_ten, n.kich_hoat, n.phai_doi_mk
         FROM nguoi_dung n
        WHERE EXISTS (SELECT 1 FROM vai_tro_nguoi_dung v WHERE v.nguoi_dung_id = n.id
                        AND v.vai_tro = 'QUAN_TRI_TRUONG' AND v.thu_hoi_luc IS NULL)
        ORDER BY n.ten_dang_nhap`,
    );
    return r.rows.map((x) => ({ id: String(x.id), tenDangNhap: x.ten_dang_nhap, hoTen: x.ho_ten, kichHoat: x.kich_hoat, phaiDoiMk: x.phai_doi_mk }));
  });
}

/** Tạo tài khoản QTT cho một trường. Trả về mật khẩu tạm (chỉ hiển thị một lần). */
export async function taoQtt(p: PhienQtht, truongId: string, v: { tenDangNhap: string; hoTen: string }, ip?: string | null) {
  const tenGoc = kiemTra(TEN_DANG_NHAP, v.tenDangNhap);
  const hoTen = kiemTra(TEN, v.hoTen);
  const matKhauTam = taoMatKhauTam();
  const bam = await bamMatKhau(matKhauTam);
  await giaoDich({ cheDo: "HE_THONG", qthtId: p.qtht.id, truongId }, async (c) => {
    const t = await layTruongHoatDong(c, truongId);
    if (t.trang_thai === "NGUNG_HOAT_DONG") throw new LoiNghiepVu("Trường đã ngừng hoạt động.");
    const tenDangNhap = ganTienTo(t.ma, tenGoc);
    const r = await c.query(
      `INSERT INTO nguoi_dung (truong_id, ten_dang_nhap, ho_ten, mat_khau_bam, phai_doi_mk) VALUES ($1,$2,$3,$4,true) RETURNING id`,
      [truongId, tenDangNhap, hoTen, bam],
    );
    const id = String(r.rows[0].id);
    await c.query(`INSERT INTO vai_tro_nguoi_dung (truong_id, nguoi_dung_id, vai_tro) VALUES ($1,$2,'QUAN_TRI_TRUONG')`, [truongId, id]);
    await ghiLichSu(c, { truongId, qthtId: p.qtht.id, hoTen: p.qtht.hoTen, vaiTro: "QTHT", ip },
      { bang: "nguoi_dung", banGhiId: id, hanhDong: "THEM", moi: { tenDangNhap, hoTen, vaiTro: ["QUAN_TRI_TRUONG"] } });
    await ghiNhatKyHeThong(c, { qthtId: p.qtht.id, truongId, hanhDong: "TAO_QTT", chiTiet: { id, tenDangNhap }, ip });
  });
  return { matKhauTam };
}

async function layQtt(c: import("pg").PoolClient, nguoiDungId: string) {
  const r = await c.query(
    `SELECT n.id, n.ten_dang_nhap FROM nguoi_dung n
      WHERE n.id = $1 AND EXISTS (SELECT 1 FROM vai_tro_nguoi_dung v WHERE v.nguoi_dung_id = n.id
                                    AND v.vai_tro = 'QUAN_TRI_TRUONG' AND v.thu_hoi_luc IS NULL)
      FOR UPDATE`,
    [nguoiDungId],
  );
  if (!r.rows[0]) throw new LoiNghiepVu("Không tìm thấy tài khoản quản trị trường.");
  return r.rows[0];
}

/** Đặt lại mật khẩu tạm cho QTT (mở khóa luôn nếu đang khóa). */
export async function datLaiMatKhauQtt(p: PhienQtht, truongId: string, nguoiDungId: string, ip?: string | null) {
  const matKhauTam = taoMatKhauTam();
  const bam = await bamMatKhau(matKhauTam);
  await giaoDich({ cheDo: "HE_THONG", qthtId: p.qtht.id, truongId }, async (c) => {
    await layQtt(c, nguoiDungId);
    await c.query(
      `UPDATE nguoi_dung SET mat_khau_bam = $2, phai_doi_mk = true, kich_hoat = true, phien_ban = phien_ban + 1, sua_luc = now() WHERE id = $1`,
      [nguoiDungId, bam],
    );
    await c.query(`UPDATE phien_dang_nhap SET thu_hoi_luc = now() WHERE truong_id = $1 AND nguoi_dung_id = $2 AND thu_hoi_luc IS NULL`, [truongId, nguoiDungId]);
    await ghiLichSu(c, { truongId, qthtId: p.qtht.id, hoTen: p.qtht.hoTen, vaiTro: "QTHT", ip },
      { bang: "nguoi_dung", banGhiId: nguoiDungId, hanhDong: "DAT_LAI_MAT_KHAU" });
    await ghiNhatKyHeThong(c, { qthtId: p.qtht.id, truongId, hanhDong: "DAT_LAI_MAT_KHAU_QTT", chiTiet: { nguoiDungId }, ip });
  });
  return { matKhauTam };
}

export async function khoaQtt(p: PhienQtht, truongId: string, nguoiDungId: string, khoa: boolean, ip?: string | null) {
  await giaoDich({ cheDo: "HE_THONG", qthtId: p.qtht.id, truongId }, async (c) => {
    await layQtt(c, nguoiDungId);
    await c.query(`UPDATE nguoi_dung SET kich_hoat = $2, phien_ban = phien_ban + 1, sua_luc = now() WHERE id = $1`, [nguoiDungId, !khoa]);
    if (khoa) {
      await c.query(`UPDATE phien_dang_nhap SET thu_hoi_luc = now() WHERE truong_id = $1 AND nguoi_dung_id = $2 AND thu_hoi_luc IS NULL`, [truongId, nguoiDungId]);
    }
    await ghiLichSu(c, { truongId, qthtId: p.qtht.id, hoTen: p.qtht.hoTen, vaiTro: "QTHT", ip },
      { bang: "nguoi_dung", banGhiId: nguoiDungId, hanhDong: khoa ? "KHOA_TAI_KHOAN" : "MO_KHOA_TAI_KHOAN" });
    await ghiNhatKyHeThong(c, { qthtId: p.qtht.id, truongId, hanhDong: khoa ? "KHOA_QTT" : "MO_KHOA_QTT", chiTiet: { nguoiDungId }, ip });
  });
}

/** Tạo tài khoản QTHT đầu tiên (chạy bằng lệnh npm run tao-qtht, không qua giao diện). */
export async function taoQthtDauTien(v: { tenDangNhap: string; hoTen: string; matKhau: string }) {
  const tenDangNhap = kiemTra(TEN_DANG_NHAP, v.tenDangNhap);
  const hoTen = kiemTra(TEN, v.hoTen);
  if (v.matKhau.length < 8) throw new LoiNghiepVu("Mật khẩu phải có ít nhất 8 ký tự.");
  const bam = await bamMatKhau(v.matKhau);
  return giaoDich({ cheDo: "KHONG" }, async (c) => {
    const r = await c.query(
      `INSERT INTO quan_tri_he_thong (ten_dang_nhap, ho_ten, mat_khau_bam, phai_doi_mk) VALUES ($1,$2,$3,false) RETURNING id`,
      [tenDangNhap, hoTen, bam],
    );
    await ghiNhatKyHeThong(c, { qthtId: String(r.rows[0].id), hanhDong: "TAO_QTHT", chiTiet: { tenDangNhap } });
    return String(r.rows[0].id);
  });
}

// ================= Theo dõi các trường đang dùng (chỉ số tổng hợp, không đọc dữ liệu nghiệp vụ) =================
export type TruongTheoDoi = TruongTomTat & {
  tuDangKy: boolean; emailDangKy: string | null;
  soTaiKhoan: number; soTaiKhoanHoatDong: number; theoVaiTro: Record<string, number>;
  dung7Ngay: number; dung30Ngay: number; lanCuoi: Date | null; soLanDangNhap30Ngay: number; moi30Ngay: boolean;
};

export async function theoDoiTruong(p: PhienQtht): Promise<TruongTheoDoi[]> {
  const ds = await danhSachTruong(p);
  // Bảng không có RLS: phiên đăng nhập, email chủ tài khoản, nhật ký hệ thống
  const chung = await giaoDich({ cheDo: "HE_THONG", qthtId: p.qtht.id }, async (c) => {
    const phien = await c.query(
      `SELECT truong_id,
              count(DISTINCT nguoi_dung_id) FILTER (WHERE hoat_dong_luc > now() - interval '7 days')  AS d7,
              count(DISTINCT nguoi_dung_id) FILTER (WHERE hoat_dong_luc > now() - interval '30 days') AS d30,
              count(*) FILTER (WHERE tao_luc > now() - interval '30 days') AS lan30,
              max(hoat_dong_luc) AS cuoi
         FROM phien_dang_nhap WHERE truong_id IS NOT NULL GROUP BY truong_id`);
    const chu = await c.query(`SELECT DISTINCT ON (truong_id) truong_id, email FROM tai_khoan_chu ORDER BY truong_id, tao_luc, id`);
    const qthtTao = await c.query(`SELECT DISTINCT truong_id FROM nhat_ky_he_thong WHERE hanh_dong = 'TAO_TRUONG' AND truong_id IS NOT NULL`);
    return {
      phien: new Map(phien.rows.map((r) => [String(r.truong_id), r])),
      chu: new Map(chu.rows.map((r) => [String(r.truong_id), r.email as string])),
      qthtTao: new Set(qthtTao.rows.map((r) => String(r.truong_id))),
    };
  });
  const kq: TruongTheoDoi[] = [];
  for (const t of ds) {
    const tk = await giaoDich({ cheDo: "HE_THONG", qthtId: p.qtht.id, truongId: t.id }, async (c) => {
      const n = await c.query(`SELECT count(*)::int AS tong, count(*) FILTER (WHERE kich_hoat)::int AS hd FROM nguoi_dung`);
      const v = await c.query(`SELECT vai_tro, count(DISTINCT nguoi_dung_id)::int AS so FROM vai_tro_nguoi_dung WHERE thu_hoi_luc IS NULL GROUP BY vai_tro`);
      return { tong: n.rows[0].tong as number, hd: n.rows[0].hd as number, vt: Object.fromEntries(v.rows.map((r) => [r.vai_tro, r.so])) };
    });
    const ph = chung.phien.get(t.id);
    kq.push({
      ...t,
      tuDangKy: !chung.qthtTao.has(t.id) && chung.chu.has(t.id),
      emailDangKy: chung.chu.get(t.id) ?? null,
      soTaiKhoan: tk.tong, soTaiKhoanHoatDong: tk.hd, theoVaiTro: tk.vt,
      dung7Ngay: Number(ph?.d7 ?? 0), dung30Ngay: Number(ph?.d30 ?? 0),
      soLanDangNhap30Ngay: Number(ph?.lan30 ?? 0), lanCuoi: ph?.cuoi ?? null,
      moi30Ngay: +t.taoLuc > Date.now() - 30 * 864e5,
    });
  }
  return kq;
}
