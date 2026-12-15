// Đồng bộ kết quả thi đua (tuần đã chốt) sang Google Sheets của từng trường.
// - Mỗi trường kết nối bằng tài khoản Google của Đoàn trường / Quản trị trường (OAuth 2.0, quyền drive.file).
// - Refresh token mã hóa AES-256-GCM; access token chỉ nằm trong bộ nhớ.
// - Mỗi lần đồng bộ dựng lại toàn bộ bảng từ PostgreSQL theo ID tuần / ID lớp, nên chạy lại bao nhiêu lần cũng không trùng, không lệch.
// - Lỗi Google không bao giờ làm mất kết quả đã chốt: yêu cầu chuyển "Chờ đồng bộ lại" và được chạy lại sau.
import { z } from "zod";
import type { PoolClient } from "pg";
import { giaoDich, type NguCanh } from "@/lib/db";
import { KhongCoQuyen, LoiNghiepVu } from "@/lib/loi";
import { googleBat } from "@/lib/auth/google";
import { LoiGoogle, layAccessToken, thuHoiToken, type KetQuaDoiMa } from "@/lib/google/oauth";
import * as gs from "@/lib/google/sheets";
import { giaiMa, maHoa } from "@/lib/ma-hoa";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, kiemTra } from "@/lib/services/kiem-tra";
import { hocKyMacDinh } from "@/lib/services/nam-hoc";
import { SO_TUAN_HK1 } from "@/lib/services/cham-diem";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { gioVN } from "@/lib/dinh-dang";

const MUC = "google";
const XEM = ["QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG"] as const;
const KET_NOI = ["DOAN_TRUONG", "QUAN_TRI_TRUONG"] as const;
const EMAIL = z.string().trim().toLowerCase().max(254, "Email quá dài.").regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Email không đúng định dạng.");

// ===================== Email Google của người dùng =====================

export type EmailGoogle = { email: string; daXacMinh: boolean; xacMinhLuc: string | null } | null;

export async function emailGoogleCuaToi(p: PhienTruong): Promise<EmailGoogle> {
  return giaoDich(nguCanh(p), async (c) => {
    const r = (await c.query(`SELECT email, xac_minh_luc FROM xac_minh_email WHERE nguoi_dung_id = $1`, [p.nguoiDung.id])).rows[0];
    return r ? { email: r.email, daXacMinh: !!r.xac_minh_luc, xacMinhLuc: r.xac_minh_luc ? new Date(r.xac_minh_luc).toISOString() : null } : null;
  });
}

/** Tài khoản Đoàn trường bắt buộc có email Google đã xác minh (chỉ khi hệ thống đã cấu hình Google). */
export async function canBoSungEmail(p: PhienTruong): Promise<boolean> {
  if (!googleBat() || !coVaiTro(p, "DOAN_TRUONG")) return false;
  const e = await emailGoogleCuaToi(p);
  return !e?.daXacMinh;
}

/** Khai báo (hoặc đổi) email Google. Email mới phải xác minh lại. */
export async function khaiBaoEmail(p: PhienTruong, emailNhap: string, ip?: string | null): Promise<string> {
  const email = kiemTra(EMAIL, emailNhap);
  return giaoDich(nguCanh(p), async (c) => {
    const khac = (await c.query(`SELECT 1 FROM tai_khoan_chu WHERE lower(email) = $1 AND NOT (truong_id = $2 AND nguoi_dung_id = $3)`,
      [email, p.truong.id, p.nguoiDung.id])).rowCount;
    if (khac) throw new LoiNghiepVu("Email này đang gắn với tài khoản khác.");
    const cu = (await c.query(`SELECT email, xac_minh_luc FROM xac_minh_email WHERE nguoi_dung_id = $1`, [p.nguoiDung.id])).rows[0];
    if (cu?.email === email) return email;
    // Chỉ mục duy nhất trên email (mọi trường) chặn một email Google gắn với hai tài khoản, kể cả khác trường.
    await c.query("SAVEPOINT email_g");
    try {
      if (cu) await c.query(`UPDATE xac_minh_email SET email = $2, google_sub = NULL, khai_bao_luc = now(), xac_minh_luc = NULL WHERE nguoi_dung_id = $1`, [p.nguoiDung.id, email]);
      else await c.query(`INSERT INTO xac_minh_email (truong_id, nguoi_dung_id, email) VALUES ($1,$2,$3)`, [p.truong.id, p.nguoiDung.id, email]);
    } catch (e) {
      if ((e as { code?: string }).code !== "23505") throw e;
      await c.query("ROLLBACK TO SAVEPOINT email_g");
      throw new LoiNghiepVu("Email này đang gắn với tài khoản khác.");
    }
    await ghiLichSu(c, nguoiThucHien(p, p.vaiTro[0]?.vaiTro ?? "", ip), { bang: "xac_minh_email", banGhiId: p.nguoiDung.id, hanhDong: cu ? "SUA" : "THEM", cu: cu ? { email: cu.email } : undefined, moi: { email } });
    return email;
  });
}

/** Xác minh: Google trả về email đã xác minh; phải đúng email đã khai báo. */
export async function xacMinhEmail(p: PhienTruong, g: { sub: string; email: string }, ip?: string | null): Promise<void> {
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT email FROM xac_minh_email WHERE nguoi_dung_id = $1 FOR UPDATE`, [p.nguoiDung.id])).rows[0];
    if (!cu) throw new LoiNghiepVu("Bạn chưa khai báo email Google.");
    if (cu.email !== g.email.toLowerCase()) {
      throw new LoiNghiepVu(`Bạn đã đăng nhập Google bằng ${g.email}, khác email đã khai báo (${cu.email}). Hãy chọn đúng tài khoản Google.`);
    }
    await c.query(`UPDATE xac_minh_email SET google_sub = $2, xac_minh_luc = now() WHERE nguoi_dung_id = $1`, [p.nguoiDung.id, g.sub]);
    await ghiLichSu(c, nguoiThucHien(p, p.vaiTro[0]?.vaiTro ?? "", ip), { bang: "xac_minh_email", banGhiId: p.nguoiDung.id, hanhDong: "SUA", moi: { email: cu.email, xacMinh: true } });
  });
}

// ===================== Kết nối =====================

export type TrangThaiGoogle = {
  cauHinh: boolean;
  duocKetNoi: boolean;
  emailCuaToi: EmailGoogle;
  ketNoi: { email: string; trangThai: "HOAT_DONG" | "CAN_KET_NOI_LAI"; ketNoiLuc: string; kiemTraLuc: string | null; loi: string | null; nguoiKetNoi: string } | null;
  file: { duongDan: string; kiemTraLuc: string | null } | null;
  fileCu: { duongDan: string; email: string; taoLuc: string }[];
  tuan: { id: string; ten: string; daChot: boolean; trangThai: string | null; luc: string | null; loi: string | null }[];
  lichSu: { id: string; loai: string; tenTuan: string | null; trangThai: string; soLop: number | null; soThanhCong: number | null; soThatBai: number | null; loi: string | null; cauTruc: string | null; nguoi: string | null; luc: string; lanThu: number }[];
};

export async function trangThaiGoogle(p: PhienTruong): Promise<TrangThaiGoogle> {
  batBuocVaiTro(p, ...XEM);
  const nh = p.namHoc;
  const emailCuaToi = await emailGoogleCuaToi(p);
  return giaoDich(nguCanh(p), async (c) => {
    const k = (await c.query(
      `SELECT k.email, k.trang_thai, k.ket_noi_luc, k.kiem_tra_luc, k.loi, n.ho_ten FROM ket_noi_google k JOIN nguoi_dung n ON n.id = k.nguoi_dung_id
        WHERE k.trang_thai <> 'DA_NGAT'`)).rows[0];
    const f = nh ? (await c.query(`SELECT duong_dan, kiem_tra_luc FROM google_sheet WHERE nam_hoc_id = $1 AND hien_hanh`, [nh.id])).rows[0] : null;
    const fileCu = nh ? (await c.query(
      `SELECT g.duong_dan, k.email, g.tao_luc FROM google_sheet g JOIN ket_noi_google k ON k.id = g.ket_noi_id
        WHERE g.nam_hoc_id = $1 AND NOT g.hien_hanh ORDER BY g.tao_luc DESC`, [nh.id])).rows : [];
    const tuan = nh ? (await c.query(
      `SELECT t.id, t.ten, t.trang_thai, d.trang_thai AS tt, coalesce(d.xong_luc, d.tao_luc) AS luc, d.loi
         FROM tuan t
         LEFT JOIN LATERAL (SELECT trang_thai, xong_luc, tao_luc, loi FROM dong_bo_sheet x
                             WHERE x.nam_hoc_id = t.nam_hoc_id AND (x.tuan_id = t.id OR x.tuan_id IS NULL)
                             ORDER BY x.id DESC LIMIT 1) d ON true
        WHERE t.nam_hoc_id = $1 AND NOT t.da_huy AND t.trang_thai = 'DA_CHOT' ORDER BY t.so_tuan`, [nh.id])).rows : [];
    const ls = (await c.query(
      `SELECT d.id, d.loai, t.ten, d.trang_thai, d.so_lop, d.so_thanh_cong, d.so_that_bai, d.loi, d.cau_truc, n.ho_ten, coalesce(d.xong_luc, d.tao_luc) AS luc, d.lan_thu
         FROM dong_bo_sheet d LEFT JOIN tuan t ON t.id = d.tuan_id LEFT JOIN nguoi_dung n ON n.id = d.nguoi_tao_id
        ORDER BY d.id DESC LIMIT 30`)).rows;
    return {
      cauHinh: googleBat(),
      duocKetNoi: coVaiTro(p, ...KET_NOI),
      emailCuaToi,
      ketNoi: k ? { email: k.email, trangThai: k.trang_thai, ketNoiLuc: new Date(k.ket_noi_luc).toISOString(), kiemTraLuc: k.kiem_tra_luc ? new Date(k.kiem_tra_luc).toISOString() : null, loi: k.loi, nguoiKetNoi: k.ho_ten } : null,
      file: f ? { duongDan: f.duong_dan, kiemTraLuc: f.kiem_tra_luc ? new Date(f.kiem_tra_luc).toISOString() : null } : null,
      fileCu: fileCu.map((x) => ({ duongDan: x.duong_dan, email: x.email, taoLuc: new Date(x.tao_luc).toISOString() })),
      tuan: tuan.map((x) => ({ id: String(x.id), ten: x.ten, daChot: x.trang_thai === "DA_CHOT", trangThai: x.tt, luc: x.luc ? new Date(x.luc).toISOString() : null, loi: x.loi })),
      lichSu: ls.map((x) => ({
        id: String(x.id), loai: x.loai, tenTuan: x.ten, trangThai: x.trang_thai, soLop: x.so_lop, soThanhCong: x.so_thanh_cong, soThatBai: x.so_that_bai,
        loi: x.loi, cauTruc: x.cau_truc, nguoi: x.ho_ten, luc: new Date(x.luc).toISOString(), lanThu: x.lan_thu,
      })),
    };
  });
}

/** Kiểm tra trước khi chuyển sang Google: đúng vai trò, đã xác minh email. Trả về email để gợi ý đăng nhập. */
export async function chuanBiKetNoi(p: PhienTruong): Promise<string> {
  batBuocVaiTro(p, ...KET_NOI);
  if (!googleBat()) throw new LoiNghiepVu("Hệ thống chưa cấu hình Google (quản trị hệ thống cần khai báo GOOGLE_CLIENT_ID).");
  const e = await emailGoogleCuaToi(p);
  if (!e?.daXacMinh) throw new LoiNghiepVu("Bạn cần khai báo và xác minh email Google trước khi kết nối.");
  return e.email;
}

/** Lưu kết nối sau khi Google trả mã (gọi từ route /api/google/sheets/ve). Đổi email: giữ file cũ, chia sẻ cho email mới. */
export async function luuKetNoi(p: PhienTruong, g: KetQuaDoiMa, ip?: string | null): Promise<string> {
  const vt = batBuocVaiTro(p, ...KET_NOI);
  const e = await emailGoogleCuaToi(p);
  if (!e?.daXacMinh) throw new LoiNghiepVu("Bạn cần xác minh email Google trước khi kết nối.");
  if (g.email !== e.email) throw new LoiNghiepVu(`Bạn đã chọn tài khoản Google ${g.email}, khác email đã xác minh (${e.email}). Hãy chọn đúng tài khoản.`);
  if (!g.phamVi.split(/\s+/).includes("https://www.googleapis.com/auth/drive.file")) throw new LoiNghiepVu("Bạn chưa cấp quyền tạo và sửa file Google Sheets. Hãy kết nối lại và đánh dấu đồng ý quyền này.");
  if (!g.refreshToken) throw new LoiNghiepVu("Google không cấp quyền dùng lâu dài. Hãy vào myaccount.google.com › Bảo mật › Ứng dụng bên thứ ba, gỡ ứng dụng rồi kết nối lại.");
  const ai = nguoiThucHien(p, vt, ip);
  const cu = await giaoDich(nguCanh(p), async (c) => {
    const old = (await c.query(`SELECT id, email, refresh_mh FROM ket_noi_google WHERE trang_thai <> 'DA_NGAT' FOR UPDATE`)).rows[0];
    if (old && old.email === g.email) {
      await c.query(`UPDATE ket_noi_google SET refresh_mh = $2, pham_vi = $3, trang_thai = 'HOAT_DONG', loi = NULL WHERE id = $1`, [old.id, maHoa(g.refreshToken!, MUC), g.phamVi]);
      await ghiLichSu(c, ai, { bang: "ket_noi_google", banGhiId: String(old.id), hanhDong: "SUA", moi: { email: g.email, ketNoiLai: true } });
      return null;
    }
    if (old) {
      await c.query(`UPDATE ket_noi_google SET trang_thai = 'DA_NGAT', ngat_luc = now(), loi = 'Đổi sang email ' || $2 WHERE id = $1`, [old.id, g.email]);
      await c.query(`UPDATE google_sheet SET hien_hanh = false WHERE ket_noi_id = $1 AND hien_hanh`, [old.id]);
    }
    const id = String((await c.query(
      `INSERT INTO ket_noi_google (truong_id, nguoi_dung_id, email, google_sub, refresh_mh, pham_vi) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [p.truong.id, p.nguoiDung.id, g.email, g.sub, maHoa(g.refreshToken!, MUC), g.phamVi])).rows[0].id);
    await ghiLichSu(c, ai, { bang: "ket_noi_google", banGhiId: id, hanhDong: "THEM", cu: old ? { email: old.email } : undefined, moi: { email: g.email } });
    return old ? { id: String(old.id), email: old.email as string, token: old.refresh_mh ? giaiMa(old.refresh_mh, MUC) : null } : null;
  });

  // Đồng bộ toàn bộ ngay để kiểm tra quyền ghi (tạo file nếu chưa có).
  const ketQua = await dongBoNgay(p, { loai: "KET_NOI" });
  if (cu) await chuyenFileCu(p, cu, g.email, ketQua.ok);
  if (!ketQua.ok) throw new LoiNghiepVu(`Đã kết nối nhưng ghi thử chưa được: ${ketQua.loi}`);
  return cu ? `Đã đổi sang ${g.email}. File mới đã tạo và đồng bộ; file cũ vẫn giữ trong lịch sử.` : "Kết nối thành công. File Google Sheets đã tạo và đồng bộ.";
}

/** Đổi email: chia sẻ file cũ cho email mới bằng kết nối cũ, chỉ thu hồi token cũ khi file mới đã đồng bộ được. Không xóa file nào. */
async function chuyenFileCu(p: PhienTruong, cu: { id: string; email: string; token: string | null }, emailMoi: string, fileMoiOk: boolean) {
  const ghi: string[] = [];
  if (!cu.token) ghi.push("Kết nối cũ không còn token, bỏ qua chia sẻ file cũ.");
  else {
    try {
      const at = await layAccessToken(cu.token);
      const files = await giaoDich(nguCanh(p), async (c) => (await c.query(`SELECT spreadsheet_id FROM google_sheet WHERE ket_noi_id = $1`, [cu.id])).rows);
      let so = 0;
      for (const f of files) { try { await gs.chiaSe(at, f.spreadsheet_id, emailMoi); so++; } catch { /* file đã bị xóa trên Drive: bỏ qua */ } }
      ghi.push(`Đã chia sẻ ${so}/${files.length} file cũ cho ${emailMoi}.`);
      if (fileMoiOk) { await thuHoiToken(cu.token); ghi.push("Đã thu hồi quyền của email cũ."); }
    } catch (e) {
      ghi.push(`Không chia sẻ được file cũ (${e instanceof Error ? e.message : "lỗi"}); token cũ có thể đã hết hạn.`);
    }
  }
  await giaoDich(nguCanh(p), async (c) => {
    if (fileMoiOk) await c.query(`UPDATE ket_noi_google SET refresh_mh = NULL WHERE id = $1`, [cu.id]);
    await ghiLichSu(c, nguoiThucHien(p, p.vaiTro[0]?.vaiTro ?? "", null), { bang: "ket_noi_google", banGhiId: cu.id, hanhDong: "SUA", cu: { email: cu.email }, moi: { doiSang: emailMoi, ghiChu: ghi.join(" ") } });
  });
}

export async function ngatKetNoi(p: PhienTruong, ip?: string | null): Promise<void> {
  const vt = batBuocVaiTro(p, ...KET_NOI);
  const token = await giaoDich(nguCanh(p), async (c) => {
    const k = (await c.query(`SELECT id, email, refresh_mh FROM ket_noi_google WHERE trang_thai <> 'DA_NGAT' FOR UPDATE`)).rows[0];
    if (!k) throw new LoiNghiepVu("Trường chưa kết nối Google Sheets.");
    await c.query(`UPDATE ket_noi_google SET trang_thai = 'DA_NGAT', ngat_luc = now(), refresh_mh = NULL WHERE id = $1`, [k.id]);
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "ket_noi_google", banGhiId: String(k.id), hanhDong: "HUY", cu: { email: k.email } });
    return k.refresh_mh ? giaiMa(k.refresh_mh, MUC) : null;
  });
  if (token) await thuHoiToken(token);
}

// ===================== Hàng đợi và đồng bộ =====================

type Loai = "SAU_CHOT" | "DONG_BO_LAI" | "TOAN_BO" | "KET_NOI";

async function themYeuCau(c: PoolClient, truongId: string, namHocId: string, v: { tuanId?: string | null; loai: Loai; nguoiTaoId?: string | null }): Promise<string | null> {
  const k = (await c.query(`SELECT trang_thai FROM ket_noi_google WHERE trang_thai <> 'DA_NGAT'`)).rows[0];
  if (!k) return null; // chưa kết nối: không đồng bộ
  const id = String((await c.query(
    `INSERT INTO dong_bo_sheet (truong_id, nam_hoc_id, tuan_id, loai, trang_thai, nguoi_tao_id, loi) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [truongId, namHocId, v.tuanId ?? null, v.loai, k.trang_thai === "HOAT_DONG" ? "CHUA" : "CHO_LAI", v.nguoiTaoId || null,
      k.trang_thai === "HOAT_DONG" ? null : "Cần kết nối lại Google."])).rows[0].id);
  await c.query(`INSERT INTO sheet_cho (truong_id) VALUES ($1) ON CONFLICT (truong_id) DO UPDATE SET cap_nhat_luc = now()`, [truongId]);
  return id;
}

/** Sau khi điểm thay đổi (ghi nhận, nhập điểm, mở chốt): xếp một yêu cầu đồng bộ nếu chưa có yêu cầu đang chờ. */
export async function yeuCauSauNhapDiem(p: PhienTruong, tuanId?: string | null): Promise<boolean> {
  if (!p.namHoc) return false;
  return giaoDich(nguCanh(p), async (c) => {
    if ((await c.query(`SELECT 1 FROM dong_bo_sheet WHERE trang_thai IN ('CHUA','DANG') LIMIT 1`)).rowCount) return false;
    return !!(await themYeuCau(c, p.truong.id, p.namHoc!.id, { tuanId: tuanId || null, loai: "DONG_BO_LAI", nguoiTaoId: p.nguoiDung.id }));
  });
}

/** Tạo yêu cầu đồng bộ (sau khi chốt, hoặc người dùng bấm Đồng bộ lại / Đồng bộ toàn bộ). */
export async function yeuCauDongBo(p: PhienTruong, v: { tuanId?: string | null; loai: Loai }): Promise<string | null> {
  if (v.loai !== "SAU_CHOT") batBuocVaiTro(p, ...XEM);
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  if (v.tuanId) kiemTra(ID, v.tuanId);
  return giaoDich(nguCanh(p), (c) => themYeuCau(c, p.truong.id, p.namHoc!.id, { ...v, nguoiTaoId: p.nguoiDung.id }));
}

type Luoi = { values: (string | number)[][]; soLop: number; soTuan: number; kyVong: { ten: string; diem: (number | "")[]; hk1: number | ""; hk2: number | ""; ca: number | "" }[]; tieuDe: string };

async function dungLuoi(c: PoolClient, namHocId: string): Promise<Luoi> {
  const n = (await c.query(`SELECT ten, tu_ngay, den_ngay, hk1_tu, hk1_den, hk2_tu, hk2_den FROM nam_hoc WHERE id = $1`, [namHocId])).rows[0];
  const truong = (await c.query(`SELECT t.ten FROM truong t JOIN nam_hoc n ON n.truong_id = t.id WHERE n.id = $1`, [namHocId])).rows[0];
  const hk = n.hk1_tu ? { hk1Tu: n.hk1_tu, hk1Den: n.hk1_den, hk2Tu: n.hk2_tu, hk2Den: n.hk2_den } : hocKyMacDinh(n.tu_ngay, n.den_ngay);
  const tuan = (await c.query(`SELECT id, so_tuan, tu_ngay FROM tuan WHERE nam_hoc_id = $1 AND NOT da_huy ORDER BY so_tuan`, [namHocId])).rows;
  const lop = (await c.query(
    `SELECT l.id, l.ten FROM lop l WHERE l.nam_hoc_id = $1
        AND (l.dang_dung OR EXISTS (SELECT 1 FROM ket_qua_tuan k WHERE k.lop_id = l.id))
      ORDER BY l.khoi NULLS LAST, length(l.ten), l.ten`, [namHocId])).rows;
  const diem = (await c.query(
    `SELECT p.tuan_id, k.lop_id, k.diem::text FROM ket_qua_tuan k JOIN ket_qua_tuan_phien_ban p ON p.id = k.phien_ban_id
      WHERE p.nam_hoc_id = $1 AND p.hien_hanh AND k.tinh_trang = 'CO_DIEM'`, [namHocId])).rows;
  const theo = new Map(diem.map((d) => [`${d.tuan_id}|${d.lop_id}`, Number(d.diem)]));
  // Tuần chưa chốt: lấy điểm đang có (tạm tính) để bảng luôn cập nhật; khi chốt sẽ thay bằng điểm chính thức.
  const daChot = new Set(diem.map((d) => String(d.tuan_id)));
  const tam = (await c.query(
    `SELECT d.tuan_id, d.lop_id, d.diem::text FROM diem_tuan d JOIN tuan t ON t.id = d.tuan_id
      WHERE t.nam_hoc_id = $1 AND NOT t.da_huy AND t.trang_thai <> 'DA_CHOT' AND d.huy_luc IS NULL AND d.tinh_trang = 'CO_DIEM' AND d.diem IS NOT NULL`, [namHocId])).rows;
  const tuanTam = new Set<string>();
  for (const d of tam) {
    if (daChot.has(String(d.tuan_id))) continue;
    theo.set(`${d.tuan_id}|${d.lop_id}`, Number(d.diem));
    tuanTam.add(String(d.tuan_id));
  }
  const hocKy = tuan.map((t) => hk
    ? (t.tu_ngay >= hk.hk1Tu && t.tu_ngay <= hk.hk1Den ? "HK1" : t.tu_ngay >= hk.hk2Tu && t.tu_ngay <= hk.hk2Den ? "HK2" : "")
    : (t.so_tuan <= SO_TUAN_HK1 ? "HK1" : "HK2"));
  const N = tuan.length;
  const cHK1 = gs.tenCot(2 + N), cHK2 = gs.tenCot(3 + N), cCa = gs.tenCot(4 + N);
  const cDau = "C", cCuoi = gs.tenCot(1 + N);
  const tieuDe = `BẢNG THEO DÕI THI ĐUA NĂM HỌC ${n.ten}`.toUpperCase();
  const values: (string | number)[][] = [
    [tieuDe],
    [`${truong?.ten ?? ""} · Cập nhật ${gioVN(new Date())} · Tuần ghi "(tạm)" chưa chốt, điểm còn thay đổi. Không sửa tay: lần đồng bộ sau sẽ ghi đè.`],
    ["STT", "Lớp", ...tuan.map((t) => `Tuần ${t.so_tuan}${tuanTam.has(String(t.id)) ? " (tạm)" : ""}`), "Tổng điểm HK1", "Tổng điểm HK2", "Cả năm"],
    ["", "", ...hocKy, "", "", ""],
  ];
  const lam2 = (x: number) => Math.round(x * 100) / 100;
  const kyVong: Luoi["kyVong"] = [];
  lop.forEach((l, i) => {
    const r = 5 + i;
    const ds = tuan.map((t) => theo.get(`${t.id}|${l.id}`) ?? "");
    const tong = (h: string) => {
      const x = ds.filter((d, j) => d !== "" && hocKy[j] === h) as number[];
      return x.length ? lam2(x.reduce((a, b) => a + b, 0)) : "";
    };
    const hk1 = tong("HK1"), hk2 = tong("HK2");
    kyVong.push({ ten: l.ten, diem: ds, hk1, hk2, ca: hk1 === "" && hk2 === "" ? "" : lam2(Number(hk1 || 0) + Number(hk2 || 0)) });
    const f = (h: string) => N ? `=IF(COUNTIFS($${cDau}$4:$${cCuoi}$4,"${h}",${cDau}${r}:${cCuoi}${r},"<>")=0,"",SUMIF($${cDau}$4:$${cCuoi}$4,"${h}",${cDau}${r}:${cCuoi}${r}))` : "";
    values.push([i + 1, l.ten, ...ds, f("HK1"), f("HK2"), `=IF(AND(${cHK1}${r}="",${cHK2}${r}=""),"",N(${cHK1}${r})+N(${cHK2}${r}))`]);
  });
  void cCa;
  return { values, soLop: lop.length, soTuan: N, kyVong, tieuDe };
}

const khop = (a: unknown, b: number | "") => (b === "" ? a === "" || a === undefined || a === null : typeof a === "number" && Math.abs(a - b) < 0.005);

/** Ghi lưới vào sheet, rồi đọc lại để so với PostgreSQL. */
async function ghiVaKiemTra(token: string, spreadsheetId: string, luoi: Luoi): Promise<{ soThanhCong: number; soThatBai: number; cauTruc: string }> {
  const soCot = luoi.soTuan + 5, soHang = luoi.values.length;
  const s = await gs.moBangTinh(token, spreadsheetId);
  const cauTruc: string[] = [];
  const req: unknown[] = [];
  const hangMoi = Math.max(s.soHang, soHang + 20), cotMoi = Math.max(s.soCot, soCot + 2);
  if (hangMoi !== s.soHang || cotMoi !== s.soCot) cauTruc.push(`mở rộng lưới ${s.soHang}×${s.soCot} → ${hangMoi}×${cotMoi}`);
  req.push({ updateSheetProperties: { properties: { sheetId: s.sheetId, gridProperties: { rowCount: hangMoi, columnCount: cotMoi, frozenRowCount: 4, frozenColumnCount: 2 } },
    fields: "gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)" } });
  await gs.capNhat(token, spreadsheetId, req);
  await gs.xoaGiaTri(token, spreadsheetId, gs.TEN_SHEET);
  await gs.ghiGiaTri(token, spreadsheetId, `${gs.TEN_SHEET}!A1:${gs.tenCot(soCot - 1)}${soHang}`, luoi.values);
  const vung = (r0: number, r1: number, c0: number, c1: number) => ({ sheetId: s.sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 });
  await gs.capNhat(token, spreadsheetId, [
    { unmergeCells: { range: vung(0, 2, 0, cotMoi) } },
    // Không gộp ô tiêu đề: Google không cho gộp ô vắt qua cột cố định (2 cột STT, Lớp). Chữ tiêu đề tự tràn sang phải.
    { repeatCell: { range: vung(0, 1, 0, soCot), cell: { userEnteredFormat: { textFormat: { bold: true, fontSize: 14 }, horizontalAlignment: "LEFT", wrapStrategy: "OVERFLOW_CELL" } }, fields: "userEnteredFormat(textFormat,horizontalAlignment,wrapStrategy)" } },
    { repeatCell: { range: vung(1, 2, 0, soCot), cell: { userEnteredFormat: { textFormat: { italic: true, fontSize: 9 }, horizontalAlignment: "LEFT", wrapStrategy: "OVERFLOW_CELL" } }, fields: "userEnteredFormat(textFormat,horizontalAlignment,wrapStrategy)" } },
    { repeatCell: { range: vung(2, 4, 0, soCot), cell: { userEnteredFormat: { textFormat: { bold: true }, horizontalAlignment: "CENTER", backgroundColor: { red: 0.86, green: 0.91, blue: 0.98 } } }, fields: "userEnteredFormat(textFormat,horizontalAlignment,backgroundColor)" } },
    { repeatCell: { range: vung(4, soHang, 2, soCot), cell: { userEnteredFormat: { numberFormat: { type: "NUMBER", pattern: "0.##" }, horizontalAlignment: "CENTER" } }, fields: "userEnteredFormat(numberFormat,horizontalAlignment)" } },
    { repeatCell: { range: vung(2, soHang, soCot - 3, soCot), cell: { userEnteredFormat: { backgroundColor: { red: 1, green: 0.95, blue: 0.8 }, textFormat: { bold: true } } }, fields: "userEnteredFormat(backgroundColor,textFormat)" } },
    { setBasicFilter: { filter: { range: vung(2, soHang, 0, soCot) } } },
  ]);
  // Đọc lại để kiểm tra
  const doc = await gs.docGiaTri(token, spreadsheetId, `${gs.TEN_SHEET}!A3:${gs.tenCot(soCot - 1)}${soHang}`);
  const tieuDeHang = luoi.values[2];
  if (JSON.stringify((doc[0] ?? []).slice(0, soCot)) !== JSON.stringify(tieuDeHang)) throw new LoiGoogle("Đọc lại tiêu đề bảng không khớp.", "KIEM_TRA");
  let ok = 0, sai = 0;
  luoi.kyVong.forEach((kv, i) => {
    const h = doc[2 + i] ?? [];
    const dung = h[1] === kv.ten && kv.diem.every((d, j) => khop(h[2 + j] ?? "", d))
      && khop(h[2 + luoi.soTuan] ?? "", kv.hk1) && khop(h[3 + luoi.soTuan] ?? "", kv.hk2) && khop(h[4 + luoi.soTuan] ?? "", kv.ca);
    if (dung) ok++; else sai++;
  });
  if (doc.length - 2 > luoi.kyVong.length) sai += doc.length - 2 - luoi.kyVong.length;
  return { soThanhCong: ok, soThatBai: sai, cauTruc: [...cauTruc, `${luoi.soTuan} tuần × ${luoi.soLop} lớp`].join("; ") };
}

type KetQuaDongBo = { ok: boolean; loi?: string; thuLai?: boolean; duongDan?: string };

/** Chạy các yêu cầu đang chờ của một trường (trong ngữ cảnh trường đó). Một lần chạy dựng lại toàn bộ bảng của năm học. */
export async function chayYeuCau(nc: Extract<NguCanh, { cheDo: "TRUONG" }>): Promise<KetQuaDongBo> {
  const truongId = nc.truongId;
  const viec = await giaoDich(nc, async (c) => {
    const ids = (await c.query(
      `UPDATE dong_bo_sheet SET trang_thai = 'DANG', bat_dau_luc = now(), lan_thu = lan_thu + 1
        WHERE trang_thai IN ('CHUA','CHO_LAI') OR (trang_thai = 'DANG' AND bat_dau_luc < now() - interval '10 minutes')
        RETURNING id, nam_hoc_id`)).rows;
    if (!ids.length) { await c.query(`DELETE FROM sheet_cho WHERE truong_id = $1`, [truongId]); return null; }
    const k = (await c.query(`SELECT id, refresh_mh, trang_thai FROM ket_noi_google WHERE trang_thai <> 'DA_NGAT'`)).rows[0];
    return { ids: ids.map((x) => String(x.id)), namHocIds: [...new Set(ids.map((x) => String(x.nam_hoc_id)))], k };
  });
  if (!viec) return { ok: true };
  const ketThuc = async (kq: KetQuaDongBo, so?: { soLop: number; soThanhCong: number; soThatBai: number; cauTruc: string }) => {
    await giaoDich(nc, async (c) => {
      await c.query(
        `UPDATE dong_bo_sheet SET trang_thai = $2, loi = $3, xong_luc = now(), so_lop = $4, so_thanh_cong = $5, so_that_bai = $6, cau_truc = $7 WHERE id = ANY($1::bigint[])`,
        [viec.ids, kq.ok ? "THANH_CONG" : kq.thuLai === false ? "THAT_BAI" : "CHO_LAI", kq.loi ?? null, so?.soLop ?? null, so?.soThanhCong ?? null, so?.soThatBai ?? null, so?.cauTruc ?? null]);
      const con = (await c.query(`SELECT 1 FROM dong_bo_sheet WHERE trang_thai IN ('CHUA','DANG','CHO_LAI') LIMIT 1`)).rowCount;
      if (!con) await c.query(`DELETE FROM sheet_cho WHERE truong_id = $1`, [truongId]);
    });
    return kq;
  };
  if (!viec.k || viec.k.trang_thai !== "HOAT_DONG" || !viec.k.refresh_mh) return ketThuc({ ok: false, loi: "Chưa kết nối hoặc cần kết nối lại Google Sheets.", thuLai: true });
  let token: string;
  try {
    token = await layAccessToken(giaiMa(viec.k.refresh_mh, MUC));
  } catch (e) {
    const g = e instanceof LoiGoogle ? e : null;
    if (g?.thuHoi) {
      await giaoDich(nc, (c) => c.query(`UPDATE ket_noi_google SET trang_thai = 'CAN_KET_NOI_LAI', loi = $2 WHERE id = $1`, [viec.k.id, g.message]));
    }
    return ketThuc({ ok: false, loi: g?.message ?? "Lỗi lấy quyền truy cập Google.", thuLai: true });
  }
  let tong = { soLop: 0, soThanhCong: 0, soThatBai: 0, cauTruc: [] as string[] };
  let duongDan: string | undefined;
  try {
    for (const namHocId of viec.namHocIds) {
      const { luoi, file } = await giaoDich(nc, async (c) => ({
        luoi: await dungLuoi(c, namHocId),
        file: (await c.query(`SELECT id, spreadsheet_id, duong_dan FROM google_sheet WHERE nam_hoc_id = $1 AND hien_hanh AND ket_noi_id = $2`, [namHocId, viec.k.id])).rows[0],
      }));
      let f = file as { id: string; spreadsheet_id: string; duong_dan: string } | undefined;
      const taoMoi = async () => {
        const t = await gs.taoBangTinh(token, `Theo dõi thi đua – ${luoi.tieuDe.replace("BẢNG THEO DÕI THI ĐUA ", "")}`);
        const id = await giaoDich(nc, async (c) => {
          await c.query(`UPDATE google_sheet SET hien_hanh = false WHERE nam_hoc_id = $1 AND hien_hanh`, [namHocId]);
          return String((await c.query(
            `INSERT INTO google_sheet (truong_id, nam_hoc_id, ket_noi_id, spreadsheet_id, sheet_id, duong_dan) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
            [truongId, namHocId, viec.k.id, t.spreadsheetId, t.sheetId, t.duongDan])).rows[0].id);
        });
        tong.cauTruc.push("tạo file mới");
        return { id, spreadsheet_id: t.spreadsheetId, duong_dan: t.duongDan };
      };
      if (!f) f = await taoMoi();
      let kq;
      try {
        kq = await ghiVaKiemTra(token, f.spreadsheet_id, luoi);
      } catch (e) {
        if (!(e instanceof LoiGoogle && e.ma === "404")) throw e;
        f = await taoMoi(); // file bị xóa: tạo lại, không mất dữ liệu vì dữ liệu gốc ở PostgreSQL
        kq = await ghiVaKiemTra(token, f.spreadsheet_id, luoi);
      }
      duongDan = f.duong_dan;
      tong = { soLop: tong.soLop + luoi.soLop, soThanhCong: tong.soThanhCong + kq.soThanhCong, soThatBai: tong.soThatBai + kq.soThatBai, cauTruc: [...tong.cauTruc, kq.cauTruc] };
      await giaoDich(nc, (c) => c.query(`UPDATE google_sheet SET kiem_tra_luc = now() WHERE id = $1`, [f!.id]));
    }
    await giaoDich(nc, (c) => c.query(`UPDATE ket_noi_google SET kiem_tra_luc = now(), loi = NULL WHERE id = $1`, [viec.k.id]));
    const so = { soLop: tong.soLop, soThanhCong: tong.soThanhCong, soThatBai: tong.soThatBai, cauTruc: tong.cauTruc.join("; ") };
    if (tong.soThatBai) return ketThuc({ ok: false, loi: `Đọc lại thấy ${tong.soThatBai} dòng không khớp với dữ liệu gốc.`, thuLai: true }, so);
    return ketThuc({ ok: true, duongDan }, so);
  } catch (e) {
    const g = e instanceof LoiGoogle ? e : null;
    if (g?.thuHoi) await giaoDich(nc, (c) => c.query(`UPDATE ket_noi_google SET trang_thai = 'CAN_KET_NOI_LAI', loi = $2 WHERE id = $1`, [viec.k.id, g.message]));
    return ketThuc({ ok: false, loi: g?.message ?? (e instanceof Error ? e.message.slice(0, 300) : "Lỗi không xác định"), thuLai: g ? (gs.coTheThuLai(g) || g.thuHoi || g.ma === "KIEM_TRA") : true },
      { soLop: tong.soLop, soThanhCong: tong.soThanhCong, soThatBai: tong.soThatBai, cauTruc: tong.cauTruc.join("; ") });
  }
}

const cho = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Lịch thử lại của lần chạy đầu (giây). Kiểm thử có thể rút ngắn. */
export const LICH_THU_LAI = { giay: [2, 5, 15] };

/** Tạo yêu cầu và chạy ngay (thử lại tối đa 3 lần với lỗi tạm thời). */
export async function dongBoNgay(p: PhienTruong, v: { tuanId?: string | null; loai: Loai }): Promise<KetQuaDongBo> {
  const id = await yeuCauDongBo(p, v);
  if (!id) return { ok: false, loi: "Trường chưa kết nối Google Sheets.", thuLai: false };
  return chayCoThuLai(nguCanh(p) as Extract<NguCanh, { cheDo: "TRUONG" }>);
}

export async function chayCoThuLai(nc: Extract<NguCanh, { cheDo: "TRUONG" }>): Promise<KetQuaDongBo> {
  let kq = await chayYeuCau(nc);
  for (const s of LICH_THU_LAI.giay) {
    if (kq.ok || kq.thuLai === false) break;
    const k = await giaoDich(nc, async (c) => (await c.query(`SELECT trang_thai FROM ket_noi_google WHERE trang_thai <> 'DA_NGAT'`)).rows[0]);
    if (k?.trang_thai !== "HOAT_DONG") break; // cần kết nối lại: không thử nữa
    await cho(s * 1000);
    kq = await chayYeuCau(nc);
  }
  return kq;
}

/** Lịch chạy hằng ngày: chạy lại yêu cầu tồn đọng của mọi trường. */
export async function chayTonDong(): Promise<{ soTruong: number; ok: number }> {
  const ds = await giaoDich({ cheDo: "KHONG" }, async (c) => (await c.query(`SELECT truong_id FROM sheet_cho ORDER BY cap_nhat_luc LIMIT 200`)).rows);
  let ok = 0;
  for (const r of ds) {
    const kq = await chayYeuCau({ cheDo: "TRUONG", truongId: String(r.truong_id), nguoiDungId: "" }).catch(() => ({ ok: false }));
    if (kq.ok) ok++;
  }
  return { soTruong: ds.length, ok };
}

export function kiemTraQuyenXem(p: PhienTruong) {
  if (!coVaiTro(p, ...XEM)) throw new KhongCoQuyen();
}
