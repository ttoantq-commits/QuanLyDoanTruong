// Quản trị trường (QTT): tài khoản và vai trò trong trường (G0_FINAL 3.1, mục 5).
import { z } from "zod";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { bamMatKhau, taoMatKhauTam } from "@/lib/auth/mat-khau";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { HO_TEN, ID, TEN_DANG_NHAP, kiemTra } from "@/lib/services/kiem-tra";
import { thuHoiPhienNguoiDung, type PhienTruong } from "@/lib/services/xac-thuc";
import { homNayVN } from "@/lib/dinh-dang";
import { TEN_VAI_TRO, VAI_TRO, VAI_TRO_CO_LOP, type VaiTro } from "@/lib/vai-tro";

export type TaiKhoan = {
  id: string;
  tenDangNhap: string;
  hoTen: string;
  kichHoat: boolean;
  phaiDoiMk: boolean;
  mkMacDinh: boolean;
  /** Người thật gắn với tài khoản: "Giáo viên" / "Học sinh lớp 10A1" (năm học hiện tại). */
  laAi: string | null;
  vaiTro: { id: string; vaiTro: VaiTro; lopId: string | null; tenLop: string | null }[];
};

export async function danhSachTaiKhoan(p: PhienTruong): Promise<TaiKhoan[]> {
  batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  return giaoDich(nguCanh(p), async (c) => {
    const nd = await c.query(
      `SELECT n.id, n.ten_dang_nhap, n.ho_ten, n.kich_hoat, n.phai_doi_mk, n.mk_mac_dinh,
              CASE WHEN g.id IS NOT NULL THEN 'Giáo viên' WHEN h.id IS NOT NULL THEN 'Học sinh lớp ' || l.ten END AS la_ai
         FROM nguoi_dung n
         LEFT JOIN giao_vien g ON g.nguoi_dung_id = n.id AND g.nam_hoc_id = $1
         LEFT JOIN hoc_sinh h ON h.nguoi_dung_id = n.id AND h.nam_hoc_id = $1
         LEFT JOIN lop l ON l.id = h.lop_id
        ORDER BY lower(n.ten_dang_nhap)`, [p.namHoc?.id ?? "0"]);
    const vt = await c.query(
      `SELECT v.id, v.nguoi_dung_id, v.vai_tro, v.lop_id, l.ten AS ten_lop
         FROM vai_tro_nguoi_dung v LEFT JOIN lop l ON l.id = v.lop_id
        WHERE v.thu_hoi_luc IS NULL ORDER BY v.vai_tro`,
    );
    return nd.rows.map((n) => ({
      id: String(n.id),
      tenDangNhap: n.ten_dang_nhap,
      hoTen: n.ho_ten,
      kichHoat: n.kich_hoat,
      phaiDoiMk: n.phai_doi_mk,
      mkMacDinh: n.mk_mac_dinh,
      laAi: n.la_ai,
      vaiTro: vt.rows
        .filter((v) => String(v.nguoi_dung_id) === String(n.id))
        .map((v) => ({ id: String(v.id), vaiTro: v.vai_tro, lopId: v.lop_id ? String(v.lop_id) : null, tenLop: v.ten_lop })),
    }));
  });
}

const VAI_TRO_SCHEMA = z.enum(VAI_TRO, { error: "Vai trò không hợp lệ." });

export async function ganVaiTroTrongGd(
  c: import("pg").PoolClient,
  p: PhienTruong,
  nguoiDungId: string,
  vaiTro: VaiTro,
  lopId: string | null,
) {
  if (VAI_TRO_CO_LOP.includes(vaiTro)) {
    if (!lopId) throw new LoiNghiepVu(`Vai trò ${TEN_VAI_TRO[vaiTro]} cần chọn lớp.`);
    const l = await c.query(`SELECT l.id FROM lop l JOIN nam_hoc n ON n.id = l.nam_hoc_id WHERE l.id = $1`, [lopId]);
    if (!l.rows[0]) throw new LoiNghiepVu("Không tìm thấy lớp.");
  } else {
    lopId = null;
  }
  const r = await c.query(
    `INSERT INTO vai_tro_nguoi_dung (truong_id, nguoi_dung_id, vai_tro, lop_id) VALUES ($1,$2,$3,$4) RETURNING id`,
    [p.truong.id, nguoiDungId, vaiTro, lopId],
  );
  return String(r.rows[0].id);
}

/** Tên đăng nhập luôn có dạng <mã trường>.<tên>: "c3mq" + "nguyenvanan" → "c3mq.nguyenvanan". */
export function ganTienTo(maTruong: string, ten: string): string {
  const tt = `${maTruong.toLowerCase()}.`;
  return ten.toLowerCase().startsWith(tt) ? ten : `${tt}${ten}`.slice(0, 50);
}

/** Tạo tài khoản trong trường. Trả về mật khẩu tạm (hiển thị một lần; người dùng phải đổi khi đăng nhập lần đầu). */
export async function taoTaiKhoan(
  p: PhienTruong,
  v: { tenDangNhap: string; hoTen: string; vaiTro: string[]; lopId?: string | null },
  ip?: string | null,
) {
  const vtDung = batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const tenDangNhap = ganTienTo(p.truong.ma, kiemTra(TEN_DANG_NHAP, v.tenDangNhap));
  const hoTen = kiemTra(HO_TEN, v.hoTen);
  const dsVaiTro = kiemTra(z.array(VAI_TRO_SCHEMA), [...new Set(v.vaiTro)]);
  const lopId = v.lopId ? kiemTra(ID, v.lopId) : null;
  const matKhauTam = taoMatKhauTam();
  const bam = await bamMatKhau(matKhauTam);
  const id = await giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `INSERT INTO nguoi_dung (truong_id, ten_dang_nhap, ho_ten, mat_khau_bam, phai_doi_mk) VALUES ($1,$2,$3,$4,true) RETURNING id`,
      [p.truong.id, tenDangNhap, hoTen, bam],
    );
    const id = String(r.rows[0].id);
    for (const vt of dsVaiTro) await ganVaiTroTrongGd(c, p, id, vt, lopId);
    await ghiLichSu(c, nguoiThucHien(p, vtDung, ip), {
      bang: "nguoi_dung", banGhiId: id, hanhDong: "THEM", moi: { tenDangNhap, hoTen, vaiTro: dsVaiTro, lopId },
    });
    return id;
  });
  return { id, matKhauTam };
}

async function layTaiKhoanKhoa(c: import("pg").PoolClient, id: string) {
  const r = await c.query(`SELECT id, ten_dang_nhap, ho_ten, kich_hoat FROM nguoi_dung WHERE id = $1 FOR UPDATE`, [id]);
  if (!r.rows[0]) throw new LoiNghiepVu("Không tìm thấy tài khoản.");
  return r.rows[0] as { id: string; ten_dang_nhap: string; ho_ten: string; kich_hoat: boolean };
}

export async function suaHoTen(p: PhienTruong, nguoiDungId: string, hoTenMoi: string, ip?: string | null) {
  const vtDung = batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const id = kiemTra(ID, nguoiDungId);
  const hoTen = kiemTra(HO_TEN, hoTenMoi);
  await giaoDich(nguCanh(p), async (c) => {
    const cu = await layTaiKhoanKhoa(c, id);
    await c.query(`UPDATE nguoi_dung SET ho_ten = $2, sua_luc = now() WHERE id = $1`, [id, hoTen]);
    await ghiLichSu(c, nguoiThucHien(p, vtDung, ip), { bang: "nguoi_dung", banGhiId: id, hanhDong: "SUA", cu: { hoTen: cu.ho_ten }, moi: { hoTen } });
  });
}

/** Mỗi người tự sửa họ tên của mình (dùng trong báo cáo, chữ ký). */
export async function suaHoTenCuaToi(p: PhienTruong, hoTenMoi: string, ip?: string | null) {
  const hoTen = kiemTra(HO_TEN, hoTenMoi);
  const id = p.nguoiDung.id;
  await giaoDich(nguCanh(p), async (c) => {
    const cu = await c.query(`SELECT ho_ten FROM nguoi_dung WHERE id = $1`, [id]);
    await c.query(`UPDATE nguoi_dung SET ho_ten = $2, sua_luc = now() WHERE id = $1`, [id, hoTen]);
    await ghiLichSu(c, nguoiThucHien(p, p.vaiTro[0]?.vaiTro ?? "CA_NHAN", ip), { bang: "nguoi_dung", banGhiId: id, hanhDong: "SUA", cu: { hoTen: cu.rows[0]?.ho_ten }, moi: { hoTen } });
  });
}

export async function khoaTaiKhoan(p: PhienTruong, nguoiDungId: string, khoa: boolean, ip?: string | null) {
  const vtDung = batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const id = kiemTra(ID, nguoiDungId);
  if (khoa && id === p.nguoiDung.id) throw new LoiNghiepVu("Không thể tự khóa tài khoản của chính mình.");
  await giaoDich(nguCanh(p), async (c) => {
    await layTaiKhoanKhoa(c, id);
    await c.query(`UPDATE nguoi_dung SET kich_hoat = $2, phien_ban = phien_ban + 1, sua_luc = now() WHERE id = $1`, [id, !khoa]);
    if (khoa) await thuHoiPhienNguoiDung(c, p.truong.id, id);
    await ghiLichSu(c, nguoiThucHien(p, vtDung, ip), {
      bang: "nguoi_dung", banGhiId: id, hanhDong: khoa ? "KHOA_TAI_KHOAN" : "MO_KHOA_TAI_KHOAN",
    });
  });
}

/** Đặt mật khẩu tạm mới (dùng khi người dùng quên mật khẩu hoặc mở khóa). */
export async function datLaiMatKhau(p: PhienTruong, nguoiDungId: string, ip?: string | null, matKhauMoi?: string) {
  const vtDung = batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const id = kiemTra(ID, nguoiDungId);
  const tuDat = !!matKhauMoi?.trim();
  if (tuDat && matKhauMoi!.length < 6) throw new LoiNghiepVu("Mật khẩu mới phải có ít nhất 6 ký tự.");
  if (tuDat && matKhauMoi!.length > 200) throw new LoiNghiepVu("Mật khẩu quá dài.");
  const matKhauTam = tuDat ? matKhauMoi! : taoMatKhauTam();
  const bam = await bamMatKhau(matKhauTam);
  await giaoDich(nguCanh(p), async (c) => {
    await layTaiKhoanKhoa(c, id);
    await c.query(
      `UPDATE nguoi_dung SET mat_khau_bam = $2, phai_doi_mk = true, phien_ban = phien_ban + 1, sua_luc = now() WHERE id = $1`,
      [id, bam],
    );
    await thuHoiPhienNguoiDung(c, p.truong.id, id);
    await ghiLichSu(c, nguoiThucHien(p, vtDung, ip), { bang: "nguoi_dung", banGhiId: id, hanhDong: "DAT_LAI_MAT_KHAU" });
  });
  return { matKhauTam };
}

export async function ganVaiTro(p: PhienTruong, nguoiDungId: string, vaiTro: string, lopId: string | null, ip?: string | null) {
  const vtDung = batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const id = kiemTra(ID, nguoiDungId);
  const vt = kiemTra(VAI_TRO_SCHEMA, vaiTro);
  const lop = lopId ? kiemTra(ID, lopId) : null;
  await giaoDich(nguCanh(p), async (c) => {
    await layTaiKhoanKhoa(c, id);
    const vtId = await ganVaiTroTrongGd(c, p, id, vt, lop);
    await ghiLichSu(c, nguoiThucHien(p, vtDung, ip), {
      bang: "vai_tro_nguoi_dung", banGhiId: vtId, hanhDong: "DOI_QUYEN", moi: { nguoiDungId: id, vaiTro: vt, lopId: lop, thaoTac: "GAN" },
    });
  });
}

export async function thuHoiVaiTro(p: PhienTruong, vaiTroId: string, ip?: string | null) {
  const vtDung = batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const id = kiemTra(ID, vaiTroId);
  await giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT id, nguoi_dung_id, vai_tro, lop_id FROM vai_tro_nguoi_dung WHERE id = $1 AND thu_hoi_luc IS NULL FOR UPDATE`,
      [id],
    );
    const v = r.rows[0];
    if (!v) throw new LoiNghiepVu("Không tìm thấy vai trò.");
    if (v.vai_tro === "QUAN_TRI_TRUONG") {
      if (String(v.nguoi_dung_id) === p.nguoiDung.id) throw new LoiNghiepVu("Không thể tự thu hồi quyền Quản trị trường của chính mình.");
    }
    await c.query(`UPDATE vai_tro_nguoi_dung SET thu_hoi_luc = now() WHERE id = $1`, [id]);
    await ghiLichSu(c, nguoiThucHien(p, vtDung, ip), {
      bang: "vai_tro_nguoi_dung", banGhiId: id, hanhDong: "DOI_QUYEN",
      cu: { nguoiDungId: String(v.nguoi_dung_id), vaiTro: v.vai_tro, lopId: v.lop_id }, moi: { thaoTac: "THU_HOI" },
    });
  });
}

/** Danh sách lớp của năm học hiện tại (để gán GVCN). */
export async function danhSachLopChoGvcn(p: PhienTruong) {
  batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  if (!p.namHoc) return [];
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(`SELECT id, ten FROM lop WHERE nam_hoc_id = $1 AND dang_dung ORDER BY khoi NULLS LAST, ten`, [p.namHoc!.id]);
    return r.rows.map((x) => ({ id: String(x.id), ten: x.ten as string }));
  });
}

export type DongNhatKy = {
  id: string; luc: Date; bang: string; banGhiId: string | null; hanhDong: string; hoTen: string | null;
  vaiTro: string | null; lyDo: string | null; cu: unknown; moi: unknown; ip: string | null;
};

/** Nhật ký của trường: QTT, PT, ĐT xem toàn bộ; vai trò khác không xem (Cờ đỏ xem của mình – làm ở module sau). */
/** Các ngày có nhật ký (giờ Việt Nam), mới → cũ, kèm số mục. */
export async function ngayNhatKy(p: PhienTruong, v: { trang?: number } = {}): Promise<{ ngay: string; so: number }[]> {
  batBuocVaiTro(p, "QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG");
  const trang = Math.max(1, Math.floor(v.trang ?? 1));
  return giaoDich(nguCanh(p), async (c) => (await c.query(
    `SELECT to_char((luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') AS ngay, count(*)::int AS so
       FROM lich_su_thay_doi GROUP BY 1 ORDER BY 1 DESC LIMIT 60 OFFSET $1`, [(trang - 1) * 60])).rows);
}

export async function xemNhatKy(p: PhienTruong, v: { trang?: number; ngay?: string } = {}): Promise<DongNhatKy[]> {
  batBuocVaiTro(p, "QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG");
  const trang = Math.max(1, Math.floor(v.trang ?? 1));
  const ngay = v.ngay && /^\d{4}-\d{2}-\d{2}$/.test(v.ngay) ? v.ngay : null;
  return giaoDich(nguCanh(p), async (c) => {
    const r = await c.query(
      `SELECT id, luc, bang, ban_ghi_id, hanh_dong, ho_ten_chup, vai_tro, ly_do, gia_tri_cu, gia_tri_moi, host(ip) AS ip
         FROM lich_su_thay_doi WHERE $2::date IS NULL OR (luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = $2::date
        ORDER BY luc DESC, id DESC LIMIT ${ngay ? 2000 : 100} OFFSET $1`,
      [ngay ? 0 : (trang - 1) * 100, ngay],
    );
    return r.rows.map((x) => ({
      id: String(x.id), luc: x.luc, bang: x.bang, banGhiId: x.ban_ghi_id ? String(x.ban_ghi_id) : null, hanhDong: x.hanh_dong,
      hoTen: x.ho_ten_chup, vaiTro: x.vai_tro, lyDo: x.ly_do, cu: x.gia_tri_cu, moi: x.gia_tri_moi, ip: x.ip,
    }));
  });
}

/**
 * Tạo tài khoản vai trò Cờ đỏ trong giao dịch đang mở (dùng khi thêm thành viên đội cờ đỏ).
 * Tên đăng nhập trùng thì tự thêm số (c3mq.nguyenvanan2). Người dùng phải đổi mật khẩu ở lần đăng nhập đầu.
 */
export async function taoTaiKhoanCoDoTrongGd(
  c: import("pg").PoolClient, p: PhienTruong, v: { tenDangNhap: string; hoTen: string; matKhau: string },
) {
  const goc = ganTienTo(p.truong.ma, kiemTra(TEN_DANG_NHAP, v.tenDangNhap));
  const hoTen = kiemTra(HO_TEN, v.hoTen);
  if (v.matKhau.length < 6) throw new LoiNghiepVu("Mật khẩu mặc định phải có ít nhất 6 ký tự.");
  if (v.matKhau.length > 200) throw new LoiNghiepVu("Mật khẩu quá dài.");
  let ten = goc;
  for (let i = 2; (await c.query(`SELECT 1 FROM nguoi_dung WHERE lower(ten_dang_nhap) = lower($1)`, [ten])).rowCount; i++) {
    ten = `${goc.slice(0, 48)}${i}`;
  }
  const r = await c.query(
    `INSERT INTO nguoi_dung (truong_id, ten_dang_nhap, ho_ten, mat_khau_bam, phai_doi_mk, mk_mac_dinh) VALUES ($1,$2,$3,$4,true,$5) RETURNING id`,
    [p.truong.id, ten, hoTen, await bamMatKhau(v.matKhau), v.matKhau === `${p.truong.ma.toLowerCase()}@${homNayVN().slice(0, 4)}`],
  );
  const id = String(r.rows[0].id);
  await ganVaiTroTrongGd(c, p, id, "CO_DO", null);
  return { id, tenDangNhap: ten };
}

/** Quản trị trường gắn / đổi / gỡ email cho một tài khoản (để người đó lấy lại mật khẩu qua email). */
export async function datEmailTaiKhoan(p: PhienTruong, nguoiDungId: string, email: string, ip?: string | null) {
  const vtDung = batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const id = kiemTra(ID, nguoiDungId);
  const e = email.trim() ? kiemTra(z.string().trim().toLowerCase().max(254, "Email quá dài.").regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Email không hợp lệ."), email) : null;
  await giaoDich(nguCanh(p), async (c) => {
    await layTaiKhoanKhoa(c, id);
    const cu = (await c.query(`SELECT id, email, google_sub FROM tai_khoan_chu WHERE nguoi_dung_id = $1 FOR UPDATE`, [id])).rows[0];
    if (e) {
      if ((await c.query(`SELECT 1 FROM tai_khoan_chu WHERE lower(email) = $1 AND nguoi_dung_id <> $2`, [e, id])).rowCount)
        throw new LoiNghiepVu("Email này đã được gắn với một tài khoản khác.");
      if (cu) await c.query(`UPDATE tai_khoan_chu SET email = $2 WHERE id = $1`, [cu.id, e]);
      else await c.query(`INSERT INTO tai_khoan_chu (email, truong_id, nguoi_dung_id) VALUES ($1,$2,$3)`, [e, p.truong.id, id]);
    } else if (cu) {
      if (cu.google_sub) throw new LoiNghiepVu("Tài khoản đăng nhập bằng Google, không gỡ được email.");
      await c.query(`DELETE FROM tai_khoan_chu WHERE id = $1`, [cu.id]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vtDung, ip),
      { bang: "nguoi_dung", banGhiId: id, hanhDong: "SUA", lyDo: "Đổi email", cu: { email: cu?.email ?? null }, moi: { email: e } });
  });
}

/** Email đã gắn của các tài khoản trong trường (cho trang Quản trị › Tài khoản). */
export async function emailCacTaiKhoan(p: PhienTruong): Promise<Record<string, string>> {
  batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  return giaoDich(nguCanh(p), async (c) =>
    Object.fromEntries((await c.query(`SELECT nguoi_dung_id, email FROM tai_khoan_chu WHERE truong_id = $1`, [p.truong.id])).rows
      .map((r) => [String(r.nguoi_dung_id), r.email as string])));
}
