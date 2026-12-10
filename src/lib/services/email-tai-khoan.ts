// Email của tài khoản (để đăng nhập bằng email và lấy lại mật khẩu) + quên mật khẩu qua email.
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { bamMatKhau, dungMatKhau, kiemTraMatKhauMoi } from "@/lib/auth/mat-khau";
import { coGuiEmailMacDinh, giaiMa, guiEmail, maHoa, type CauHinhGui } from "@/lib/email";
import type { PoolClient } from "pg";
import { batBuocVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { kiemTra } from "@/lib/services/kiem-tra";
import { laEmailQtht, thuHoiPhienNguoiDung, type PhienTruong } from "@/lib/services/xac-thuc";
import { ghiNhatKyHeThong } from "@/lib/services/nhat-ky";

const EMAIL = z.string().trim().toLowerCase().max(254, "Email quá dài.").regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Email không hợp lệ.");
const PHUT_HET_HAN = 30;
const bam = (t: string) => createHash("sha256").update(t).digest();

export async function emailCuaToi(p: PhienTruong): Promise<string | null> {
  return giaoDich({ cheDo: "KHONG" }, async (c) =>
    (await c.query(`SELECT email FROM tai_khoan_chu WHERE nguoi_dung_id = $1`, [p.nguoiDung.id])).rows[0]?.email ?? null);
}

/** Gắn / đổi / gỡ email của chính mình (phải nhập mật khẩu hiện tại). Email để trống = gỡ. */
export async function datEmailCuaToi(p: PhienTruong, v: { email: string; matKhau: string }, ip?: string | null) {
  const email = v.email.trim() ? kiemTra(EMAIL, v.email) : null;
  const nd = p.nguoiDung;
  await giaoDich({ cheDo: "TRUONG", truongId: p.truong.id, nguoiDungId: nd.id }, async (c) => {
    const r = await c.query(`SELECT mat_khau_bam FROM nguoi_dung WHERE id = $1`, [nd.id]);
    if (!(await dungMatKhau(r.rows[0].mat_khau_bam, v.matKhau))) throw new LoiNghiepVu("Mật khẩu hiện tại không đúng.");
    const cu = (await c.query(`SELECT id, email, google_sub FROM tai_khoan_chu WHERE nguoi_dung_id = $1 FOR UPDATE`, [nd.id])).rows[0];
    if (email) {
      const trung = await c.query(`SELECT 1 FROM tai_khoan_chu WHERE lower(email) = $1 AND nguoi_dung_id <> $2`, [email, nd.id]);
      if (trung.rowCount) throw new LoiNghiepVu("Email này đã được gắn với một tài khoản khác.");
      if (cu) await c.query(`UPDATE tai_khoan_chu SET email = $2 WHERE id = $1`, [cu.id, email]);
      else await c.query(`INSERT INTO tai_khoan_chu (email, truong_id, nguoi_dung_id) VALUES ($1,$2,$3)`, [email, p.truong.id, nd.id]);
    } else if (cu) {
      if (cu.google_sub) throw new LoiNghiepVu("Tài khoản đăng nhập bằng Google, không gỡ được email.");
      await c.query(`DELETE FROM tai_khoan_chu WHERE id = $1`, [cu.id]);
    }
    await ghiLichSu(c, { truongId: p.truong.id, nguoiDungId: nd.id, hoTen: nd.hoTen, ip },
      { bang: "nguoi_dung", banGhiId: nd.id, hanhDong: "SUA", lyDo: "Đổi email", cu: { email: cu?.email ?? null }, moi: { email } });
  });
  return email;
}

const THONG_BAO_CHUNG = `Nếu tài khoản có gắn email, liên kết đặt lại mật khẩu đã được gửi tới email đó (hiệu lực ${PHUT_HET_HAN} phút). Hãy kiểm tra cả thư rác (Spam).`;

/** Quên mật khẩu: nhập tên đăng nhập (c3mq.ten) hoặc email → gửi liên kết đặt lại. Không tiết lộ tài khoản có tồn tại hay không. */
export async function yeuCauDatLaiMatKhau(v: { tenHoacEmail: string; goc: string }, ip?: string | null): Promise<string> {
  const vao = v.tenHoacEmail.trim().toLowerCase();
  if (!vao) throw new LoiNghiepVu("Vui lòng nhập tên đăng nhập hoặc email.");
  if (vao.includes("@") && (await laEmailQtht(vao))) return yeuCauDatLaiQtht(vao, v.goc, ip);
  const tim = await giaoDich({ cheDo: "KHONG" }, async (c) => {
    if (ip) {
      const n = (await c.query(`SELECT count(*)::int AS n FROM dat_lai_mat_khau WHERE ip = $1 AND tao_luc > now() - interval '1 hour'`, [ip])).rows[0].n;
      if (n >= 10) throw new LoiNghiepVu("Đã yêu cầu quá nhiều lần. Vui lòng thử lại sau 1 giờ.");
    }
    if (vao.includes("@"))
      return (await c.query(`SELECT k.truong_id, k.nguoi_dung_id, k.email FROM tai_khoan_chu k JOIN truong t ON t.id = k.truong_id
                              WHERE lower(k.email) = $1 AND t.trang_thai = 'HOAT_DONG'`, [vao])).rows[0];
    if (!vao.includes(".")) return undefined;
    const t = (await c.query(`SELECT id FROM truong WHERE lower(ma) = $1 AND trang_thai = 'HOAT_DONG'`, [vao.slice(0, vao.indexOf("."))])).rows[0];
    return t ? { truong_id: String(t.id), nguoi_dung_id: null, email: null } : undefined;
  });
  if (!tim) return THONG_BAO_CHUNG;
  const truongId = String(tim.truong_id);
  const cauHinh = await giaoDich({ cheDo: "KHONG" }, (c) => layCauHinhGui(c, truongId));
  if (!cauHinh) throw new LoiNghiepVu("Trường chưa cài Tài khoản Gmail Đoàn trường. Hãy nhờ Quản trị trường đặt lại mật khẩu (Quản trị › Tài khoản).");
  const kq = await giaoDich({ cheDo: "TRUONG", truongId, nguoiDungId: "" }, async (c) => {
    const nd = (await c.query(
      `SELECT n.id, n.ten_dang_nhap, n.ho_ten, k.email FROM nguoi_dung n JOIN tai_khoan_chu k ON k.nguoi_dung_id = n.id
        WHERE n.kich_hoat AND ${tim.nguoi_dung_id ? "n.id = $1" : "lower(n.ten_dang_nhap) = $1"}`,
      [tim.nguoi_dung_id ? String(tim.nguoi_dung_id) : vao])).rows[0];
    if (!nd) return null;
    const n = (await c.query(`SELECT count(*)::int AS n FROM dat_lai_mat_khau WHERE nguoi_dung_id = $1 AND tao_luc > now() - interval '1 hour'`, [nd.id])).rows[0].n;
    if (n >= 3) return null;
    const token = randomBytes(32).toString("base64url");
    await c.query(
      `INSERT INTO dat_lai_mat_khau (ma_bam_token, truong_id, nguoi_dung_id, email, het_han_luc, ip)
       VALUES ($1,$2,$3,$4, now() + make_interval(mins => $5), $6)`,
      [bam(token), truongId, nd.id, nd.email, PHUT_HET_HAN, ip || null]);
    return { token, email: nd.email as string, ten: nd.ten_dang_nhap as string, hoTen: nd.ho_ten as string };
  });
  if (!kq) return THONG_BAO_CHUNG;
  const link = `${v.goc.replace(/\/$/, "")}/dat-lai-mat-khau?t=${kq.token}`;
  await guiEmail({
    den: kq.email,
    tieuDe: "Đặt lại mật khẩu – Thi đua Đoàn trường",
    noiDung: `Xin chào ${kq.hoTen},\n\nCó yêu cầu đặt lại mật khẩu cho tài khoản ${kq.ten}.\nBấm vào liên kết sau để đặt mật khẩu mới (hiệu lực ${PHUT_HET_HAN} phút, dùng một lần):\n${link}\n\nNếu không phải bạn yêu cầu, hãy bỏ qua email này.`,
    html: `<p>Xin chào ${esc(kq.hoTen)},</p><p>Có yêu cầu đặt lại mật khẩu cho tài khoản <b>${esc(kq.ten)}</b>.</p>
      <p><a href="${link}" style="display:inline-block;background:#1d4ed8;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Đặt mật khẩu mới</a></p>
      <p style="color:#64748b">Liên kết có hiệu lực ${PHUT_HET_HAN} phút và chỉ dùng được một lần. Nếu không phải bạn yêu cầu, hãy bỏ qua email này.</p>`,
  }, cauHinh).catch((e) => {
    console.error("Gửi email đặt lại mật khẩu lỗi:", (e as Error).message);
    throw new LoiNghiepVu("Không gửi được email (Gmail của trường từ chối). Báo Quản trị trường kiểm tra mục Tài khoản Gmail Đoàn trường.");
  });
  return THONG_BAO_CHUNG;
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
}

async function layYeuCau(token: string) {
  if (!token) return undefined;
  return giaoDich({ cheDo: "KHONG" }, async (c) =>
    (await c.query(`SELECT id, truong_id, nguoi_dung_id FROM dat_lai_mat_khau
                     WHERE ma_bam_token = $1 AND dung_luc IS NULL AND het_han_luc > now()`, [bam(token)])).rows[0]);
}

/** Liên kết còn dùng được không; trả về tên đăng nhập để hiển thị. */
export async function kiemTraLienKetDatLai(token: string): Promise<string | null> {
  if (token.startsWith(TIEN_TO_QTHT)) return (await layYeuCauQtht(token))?.ten_dang_nhap ?? null;
  const y = await layYeuCau(token);
  if (!y) return null;
  return giaoDich({ cheDo: "TRUONG", truongId: String(y.truong_id), nguoiDungId: "" }, async (c) =>
    (await c.query(`SELECT ten_dang_nhap FROM nguoi_dung WHERE id = $1 AND kich_hoat`, [y.nguoi_dung_id])).rows[0]?.ten_dang_nhap ?? null);
}

export async function datLaiBangLienKet(v: { token: string; matKhauMoi: string }, ip?: string | null) {
  if (v.token.startsWith(TIEN_TO_QTHT)) return datLaiQtht(v, ip);
  const y = await layYeuCau(v.token);
  if (!y) throw new LoiNghiepVu("Liên kết đã hết hạn hoặc đã được dùng. Hãy yêu cầu lại.");
  const truongId = String(y.truong_id), id = String(y.nguoi_dung_id);
  await giaoDich({ cheDo: "TRUONG", truongId, nguoiDungId: id }, async (c) => {
    const k = await c.query(`UPDATE dat_lai_mat_khau SET dung_luc = now() WHERE id = $1 AND dung_luc IS NULL RETURNING id`, [y.id]);
    if (!k.rowCount) throw new LoiNghiepVu("Liên kết đã được dùng. Hãy yêu cầu lại.");
    const nd = (await c.query(`SELECT ten_dang_nhap, ho_ten, kich_hoat FROM nguoi_dung WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!nd?.kich_hoat) throw new LoiNghiepVu("Tài khoản đang bị khóa. Liên hệ Quản trị trường.");
    kiemTraMatKhauMoi(v.matKhauMoi, nd.ten_dang_nhap);
    await c.query(`UPDATE nguoi_dung SET mat_khau_bam = $2, phai_doi_mk = false, phien_ban = phien_ban + 1, sua_luc = now() WHERE id = $1`,
      [id, await bamMatKhau(v.matKhauMoi)]);
    await thuHoiPhienNguoiDung(c, truongId, id);
    await ghiLichSu(c, { truongId, nguoiDungId: id, hoTen: nd.ho_ten, ip },
      { bang: "nguoi_dung", banGhiId: id, hanhDong: "DAT_LAI_MAT_KHAU", lyDo: "Quên mật khẩu, đặt lại qua email" });
  });
}

// ================= Quên mật khẩu của Quản trị hệ thống =================
const TIEN_TO_QTHT = "q-";

/** Hộp thư gửi cho QTHT: biến môi trường SMTP nếu có, không thì Gmail của trường đầu tiên đã gửi thử thành công. */
async function cauHinhGuiHeThong(): Promise<CauHinhGui | null> {
  if (coGuiEmailMacDinh()) return null; // guiEmail tự dùng SMTP_USER/SMTP_PASS
  const ds = await giaoDich({ cheDo: "KHONG" }, async (c) =>
    (await c.query(`SELECT truong_id FROM email_gui WHERE da_kiem_tra_luc IS NOT NULL ORDER BY da_kiem_tra_luc, truong_id`)).rows);
  for (const r of ds) {
    const ch = await giaoDich({ cheDo: "KHONG" }, (c) => layCauHinhGui(c, String(r.truong_id)));
    if (ch) return ch;
  }
  throw new LoiNghiepVu("Hệ thống chưa có hộp thư nào để gửi email. Hãy cài Tài khoản Gmail Đoàn trường ở một trường trước.");
}

async function yeuCauDatLaiQtht(email: string, goc: string, ip?: string | null): Promise<string> {
  const kq = await giaoDich({ cheDo: "KHONG" }, async (c) => {
    const q = (await c.query(`SELECT id, ten_dang_nhap, ho_ten, email FROM quan_tri_he_thong WHERE lower(email) = $1 AND kich_hoat`, [email])).rows[0];
    if (!q) return null;
    const n = (await c.query(`SELECT count(*)::int AS n FROM dat_lai_mk_qtht WHERE (qtht_id = $1 OR ($2::inet IS NOT NULL AND ip = $2::inet))
                               AND tao_luc > now() - interval '1 hour'`, [q.id, ip || null])).rows[0].n;
    if (n >= 3) return null;
    const token = TIEN_TO_QTHT + randomBytes(32).toString("base64url");
    await c.query(`INSERT INTO dat_lai_mk_qtht (ma_bam_token, qtht_id, email, het_han_luc, ip) VALUES ($1,$2,$3, now() + make_interval(mins => $4), $5)`,
      [bam(token), q.id, q.email, PHUT_HET_HAN, ip || null]);
    return { token, email: q.email as string, ten: q.ten_dang_nhap as string, hoTen: q.ho_ten as string };
  });
  if (!kq) return THONG_BAO_CHUNG;
  const ch = await cauHinhGuiHeThong();
  const link = `${goc.replace(/\/$/, "")}/dat-lai-mat-khau?t=${kq.token}`;
  await guiEmail({
    den: kq.email,
    tieuDe: "Đặt lại mật khẩu Quản trị hệ thống – Thi đua Đoàn trường",
    noiDung: `Có yêu cầu đặt lại mật khẩu cho tài khoản Quản trị hệ thống ${kq.email}.\nBấm liên kết sau để đặt mật khẩu mới (hiệu lực ${PHUT_HET_HAN} phút, dùng một lần):\n${link}\n\nNếu không phải bạn yêu cầu, hãy bỏ qua email này.`,
    html: `<p>Có yêu cầu đặt lại mật khẩu cho tài khoản <b>Quản trị hệ thống</b> ${esc(kq.email)}.</p>
      <p><a href="${link}" style="display:inline-block;background:#1d4ed8;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Đặt mật khẩu mới</a></p>
      <p style="color:#64748b">Liên kết có hiệu lực ${PHUT_HET_HAN} phút và chỉ dùng được một lần. Nếu không phải bạn yêu cầu, hãy bỏ qua email này.</p>`,
  }, ch).catch((e) => {
    console.error("Gửi email đặt lại mật khẩu QTHT lỗi:", (e as Error).message);
    throw new LoiNghiepVu("Không gửi được email. Kiểm tra lại Tài khoản Gmail Đoàn trường.");
  });
  return THONG_BAO_CHUNG;
}

async function layYeuCauQtht(token: string) {
  return giaoDich({ cheDo: "KHONG" }, async (c) =>
    (await c.query(`SELECT y.id, y.qtht_id, q.email AS ten_dang_nhap FROM dat_lai_mk_qtht y JOIN quan_tri_he_thong q ON q.id = y.qtht_id
                     WHERE y.ma_bam_token = $1 AND y.dung_luc IS NULL AND y.het_han_luc > now() AND q.kich_hoat`, [bam(token)])).rows[0] as
      { id: string; qtht_id: string; ten_dang_nhap: string } | undefined);
}

async function datLaiQtht(v: { token: string; matKhauMoi: string }, ip?: string | null) {
  const y = await layYeuCauQtht(v.token);
  if (!y) throw new LoiNghiepVu("Liên kết đã hết hạn hoặc đã được dùng. Hãy yêu cầu lại.");
  kiemTraMatKhauMoi(v.matKhauMoi, y.ten_dang_nhap);
  const moi = await bamMatKhau(v.matKhauMoi);
  await giaoDich({ cheDo: "HE_THONG", qthtId: String(y.qtht_id) }, async (c) => {
    const k = await c.query(`UPDATE dat_lai_mk_qtht SET dung_luc = now() WHERE id = $1 AND dung_luc IS NULL RETURNING id`, [y.id]);
    if (!k.rowCount) throw new LoiNghiepVu("Liên kết đã được dùng. Hãy yêu cầu lại.");
    await c.query(`UPDATE quan_tri_he_thong SET mat_khau_bam = $2, phai_doi_mk = false, phien_ban = phien_ban + 1 WHERE id = $1`, [y.qtht_id, moi]);
    await c.query(`UPDATE phien_dang_nhap SET thu_hoi_luc = now() WHERE qtht_id = $1 AND thu_hoi_luc IS NULL`, [y.qtht_id]);
    await ghiNhatKyHeThong(c, { qthtId: String(y.qtht_id), hanhDong: "DAT_LAI_MAT_KHAU", chiTiet: { cach: "email" }, ip });
  });
}

// ================= Gmail gửi thư của trường (Thiết đặt trường) =================
export async function layCauHinhGui(c: PoolClient, truongId: string): Promise<CauHinhGui | null> {
  const r = (await c.query(`SELECT dia_chi, ten_hien_thi, mat_khau_mh FROM email_gui WHERE truong_id = $1`, [truongId])).rows[0];
  if (r) {
    try { return { diaChi: r.dia_chi, matKhau: giaiMa(r.mat_khau_mh), tenHienThi: r.ten_hien_thi }; } catch { return null; }
  }
  return coGuiEmailMacDinh() ? { diaChi: process.env.SMTP_USER!, matKhau: process.env.SMTP_PASS!, tenHienThi: null } : null;
}

export async function cauHinhEmailTruong(p: PhienTruong): Promise<{ diaChi: string; tenHienThi: string; daCo: boolean; hoatDong: boolean }> {
  batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  return giaoDich(nguCanh(p), async (c) => {
    const r = (await c.query(`SELECT dia_chi, ten_hien_thi, da_kiem_tra_luc FROM email_gui WHERE truong_id = $1`, [p.truong.id])).rows[0];
    return { diaChi: r?.dia_chi ?? "", tenHienThi: r?.ten_hien_thi ?? "", daCo: !!r, hoatDong: !!r?.da_kiem_tra_luc };
  });
}

/** Lưu Gmail gửi thư của trường. Ô mật khẩu để trống = giữ mật khẩu cũ. Địa chỉ để trống = tắt gửi thư. */
export async function luuCauHinhEmailTruong(p: PhienTruong, v: { diaChi: string; matKhau: string; tenHienThi: string }, ip?: string | null) {
  const vt = batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const diaChi = v.diaChi.trim() ? kiemTra(EMAIL, v.diaChi) : null;
  const matKhau = v.matKhau.replace(/\s+/g, "");
  const tenHienThi = v.tenHienThi.trim().slice(0, 200) || null;
  if (matKhau.length > 100) throw new LoiNghiepVu("Mật khẩu ứng dụng quá dài.");
  await giaoDich(nguCanh(p), async (c) => {
    const cu = (await c.query(`SELECT dia_chi FROM email_gui WHERE truong_id = $1 FOR UPDATE`, [p.truong.id])).rows[0];
    if (!diaChi) {
      await c.query(`DELETE FROM email_gui WHERE truong_id = $1`, [p.truong.id]);
    } else if (cu) {
      if (!matKhau && cu.dia_chi.toLowerCase() !== diaChi) throw new LoiNghiepVu("Đổi Gmail thì phải nhập mật khẩu ứng dụng của Gmail mới.");
      await c.query(
        `UPDATE email_gui SET dia_chi = $2, ten_hien_thi = $3, mat_khau_mh = coalesce($4, mat_khau_mh), sua_luc = now(), nguoi_sua_id = $5,
             da_kiem_tra_luc = CASE WHEN $4::bytea IS NULL AND lower(dia_chi) = lower($2) THEN da_kiem_tra_luc END WHERE truong_id = $1`,
        [p.truong.id, diaChi, tenHienThi, matKhau ? maHoa(matKhau) : null, p.nguoiDung.id]);
    } else {
      if (!matKhau) throw new LoiNghiepVu("Vui lòng nhập mật khẩu ứng dụng (16 ký tự) của Gmail.");
      await c.query(`INSERT INTO email_gui (truong_id, dia_chi, ten_hien_thi, mat_khau_mh, nguoi_sua_id) VALUES ($1,$2,$3,$4,$5)`,
        [p.truong.id, diaChi, tenHienThi, maHoa(matKhau), p.nguoiDung.id]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), {
      bang: "truong", banGhiId: p.truong.id, hanhDong: "SUA", lyDo: "Tài khoản Gmail Đoàn trường",
      cu: { diaChi: cu?.dia_chi ?? null }, moi: { diaChi, doiMatKhau: !!matKhau },
    });
  });
}

/** Gửi thư thử bằng Gmail của trường tới chính Gmail đó (hoặc email của người bấm). */
export async function guiThuEmailTruong(p: PhienTruong): Promise<string> {
  batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const ch = await giaoDich(nguCanh(p), async (c) =>
    (await c.query(`SELECT 1 FROM email_gui WHERE truong_id = $1`, [p.truong.id])).rowCount ? layCauHinhGui(c, p.truong.id) : null);
  if (!ch) throw new LoiNghiepVu("Chưa lưu Tài khoản Gmail Đoàn trường.");
  const den = (await emailCuaToi(p)) ?? ch.diaChi;
  try {
    await guiEmail({ den, tieuDe: "Thư thử – Thi đua Đoàn trường", noiDung: `Gmail ${ch.diaChi} đã gửi thư được. Chức năng quên mật khẩu qua email đã sẵn sàng.` }, ch);
  } catch (e) {
    const m = (e as Error).message;
    throw new LoiNghiepVu(/535|Username and Password|BadCredentials|Invalid login/i.test(m)
      ? "Gmail từ chối đăng nhập: kiểm tra địa chỉ Gmail và mật khẩu ứng dụng 16 ký tự (không phải mật khẩu Gmail thường)."
      : `Không gửi được thư: ${m.slice(0, 200)}`);
  }
  await giaoDich(nguCanh(p), (c) => c.query(`UPDATE email_gui SET da_kiem_tra_luc = now() WHERE truong_id = $1`, [p.truong.id]));
  return den;
}
