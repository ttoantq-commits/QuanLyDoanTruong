// Đăng nhập, phiên, đổi mật khẩu (G0_FINAL 8.3, 11.1). Không phụ thuộc Next.js để kiểm thử được.
import { createHash, randomBytes } from "node:crypto";
import { giaoDich } from "@/lib/db";
import { CAU_HINH } from "@/lib/cau-hinh";
import { LoiNghiepVu } from "@/lib/loi";
import { bamMatKhau, dungMatKhau, kiemTraMatKhauMoi, soSanhGia } from "@/lib/auth/mat-khau";
import { ghiLichSu, ghiNhatKyHeThong } from "@/lib/services/nhat-ky";
import type { VaiTro } from "@/lib/vai-tro";

export const LOI_DANG_NHAP = "Thông tin đăng nhập không đúng hoặc tài khoản không dùng được.";
export const LOI_KHOA_TAM = `Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ${CAU_HINH.phutKhoaTam} phút.`;

export type PhienTruong = {
  loai: "TRUONG";
  phienId: string;
  truong: { id: string; ma: string; ten: string; laGiaLap: boolean };
  nguoiDung: { id: string; tenDangNhap: string; hoTen: string; phaiDoiMk: boolean };
  vaiTro: { vaiTro: VaiTro; lopId: string | null; tenLop: string | null }[];
  namHoc: { id: string; ten: string; cheDoCham: "NHAP_TONG" | "THEO_TIEU_CHI" } | null;
};

export type PhienQtht = {
  loai: "HE_THONG";
  phienId: string;
  qtht: { id: string; tenDangNhap: string; hoTen: string; phaiDoiMk: boolean };
};

export type ThongTinMay = { ip?: string | null; thietBi?: string | null };

function bamToken(token: string): Buffer {
  return createHash("sha256").update(token).digest();
}

function taoToken(): string {
  return randomBytes(32).toString("base64url"); // 256 bit
}

async function dangBiKhoaTam(maTruong: string | null, ten: string, ip: string | null | undefined): Promise<boolean> {
  return giaoDich({ cheDo: "KHONG" }, async (c) => {
    const r = await c.query(
      `SELECT
         (SELECT count(*) FROM dang_nhap_sai
           WHERE lower(coalesce(truong_ma,'')) = lower($1) AND lower(ten_dang_nhap) = lower($2)
             AND luc > now() - make_interval(mins => $3))::int AS theo_tk,
         (SELECT count(*) FROM dang_nhap_sai WHERE $4::inet IS NOT NULL AND ip = $4::inet
             AND luc > now() - make_interval(mins => $3))::int AS theo_ip`,
      [maTruong ?? "", ten, CAU_HINH.phutKhoaTam, ip || null],
    );
    return r.rows[0].theo_tk >= CAU_HINH.soLanSaiToiDa || r.rows[0].theo_ip >= CAU_HINH.soLanSaiToiDaTheoIp;
  });
}

async function ghiSai(maTruong: string | null, ten: string, ip: string | null | undefined) {
  await giaoDich({ cheDo: "KHONG" }, (c) =>
    c.query(`INSERT INTO dang_nhap_sai (truong_ma, ten_dang_nhap, ip) VALUES ($1,$2,$3)`, [maTruong, ten.slice(0, 100), ip || null]),
  );
}

/** Đăng nhập tài khoản trường: mã trường + tên đăng nhập + mật khẩu. Trả về mã phiên (đặt vào cookie). */
export async function dangNhapTruong(
  v: { maTruong: string; tenDangNhap: string; matKhau: string } & ThongTinMay,
): Promise<{ token: string; phaiDoiMk: boolean }> {
  const ten = v.tenDangNhap.trim();
  // Tên đăng nhập dạng "mãtrường.tên" (vd c3mq.nguyenvanan): mã trường lấy từ phần trước dấu chấm đầu tiên.
  const maTruong = v.maTruong.trim() || (ten.includes(".") ? ten.slice(0, ten.indexOf(".")) : "");
  // Tìm cả tên đầy đủ "c3mq.nguyenvanan" lẫn tên ngắn (khi mã trường nhập riêng: "nguyenvanan").
  const tenDayDu = ten.toLowerCase().startsWith(`${maTruong.toLowerCase()}.`) ? ten : `${maTruong}.${ten}`;
  if (!ten || !v.matKhau) throw new LoiNghiepVu("Vui lòng nhập tên đăng nhập và mật khẩu.");
  if (!maTruong) throw new LoiNghiepVu("Tên đăng nhập có dạng mãtrường.tên, ví dụ c3mq.nguyenvanan.");

  if (await dangBiKhoaTam(maTruong, ten, v.ip)) throw new LoiNghiepVu(LOI_KHOA_TAM);

  const truong = await giaoDich({ cheDo: "KHONG" }, async (c) => {
    const r = await c.query(`SELECT id, trang_thai FROM truong WHERE lower(ma) = lower($1)`, [maTruong]);
    return r.rows[0] as { id: string; trang_thai: string } | undefined;
  });
  if (!truong || truong.trang_thai !== "HOAT_DONG") {
    await soSanhGia(v.matKhau);
    await ghiSai(maTruong, ten, v.ip);
    throw new LoiNghiepVu(LOI_DANG_NHAP);
  }

  const nc = { cheDo: "TRUONG" as const, truongId: String(truong.id), nguoiDungId: "" };
  const nd = await giaoDich(nc, async (c) => {
    const r = await c.query(
      `SELECT id, ho_ten, mat_khau_bam, kich_hoat, phai_doi_mk, phien_ban FROM nguoi_dung
        WHERE truong_id = $1 AND lower(ten_dang_nhap) IN (lower($2), lower($3))
        ORDER BY (lower(ten_dang_nhap) = lower($2)) DESC LIMIT 1`,
      [truong.id, ten, tenDayDu],
    );
    return r.rows[0] as
      | { id: string; ho_ten: string; mat_khau_bam: string; kich_hoat: boolean; phai_doi_mk: boolean; phien_ban: number }
      | undefined;
  });

  const dung = nd ? await dungMatKhau(nd.mat_khau_bam, v.matKhau) : (await soSanhGia(v.matKhau), false);
  if (!nd || !dung || !nd.kich_hoat) {
    await ghiSai(maTruong, ten, v.ip);
    if (nd) {
      await giaoDich(nc, (c) =>
        ghiLichSu(c, { truongId: String(truong.id), nguoiDungId: String(nd.id), hoTen: nd.ho_ten, ip: v.ip },
          { bang: "nguoi_dung", banGhiId: nd.id, hanhDong: "DANG_NHAP_SAI", lyDo: !nd.kich_hoat ? "Tài khoản bị khóa" : "Sai mật khẩu" }),
      );
    }
    throw new LoiNghiepVu(LOI_DANG_NHAP);
  }

  const token = await taoPhienTruong(String(truong.id), nd, v);
  return { token, phaiDoiMk: nd.phai_doi_mk };
}

/** Tạo phiên đăng nhập cho một tài khoản trường đã xác thực (mật khẩu, Google hoặc vừa đăng ký). */
export async function taoPhienTruong(
  truongId: string, nd: { id: string; ho_ten: string; phien_ban: number }, may: ThongTinMay & { lyDo?: string },
): Promise<string> {
  const token = taoToken();
  await giaoDich({ cheDo: "TRUONG", truongId, nguoiDungId: String(nd.id) }, async (c) => {
    await c.query(
      `INSERT INTO phien_dang_nhap (ma_bam_token, truong_id, nguoi_dung_id, phien_ban_tk, het_han_luc, ip, thiet_bi, qua_google)
       VALUES ($1,$2,$3,$4, now() + make_interval(days => $5), $6, $7, $8)`,
      [bamToken(token), truongId, nd.id, nd.phien_ban, CAU_HINH.phien.toiDaNgay, may.ip || null, may.thietBi?.slice(0, 300) ?? null, may.lyDo === "Google"],
    );
    await ghiLichSu(c, { truongId, nguoiDungId: String(nd.id), hoTen: nd.ho_ten, ip: may.ip },
      { bang: "nguoi_dung", banGhiId: nd.id, hanhDong: "DANG_NHAP", lyDo: may.lyDo ?? null });
  });
  return token;
}

/** Đăng nhập quản trị hệ thống (trang riêng, không có mã trường). */
export async function dangNhapQtht(
  v: { tenDangNhap: string; matKhau: string } & ThongTinMay,
): Promise<{ token: string; phaiDoiMk: boolean }> {
  const ten = v.tenDangNhap.trim();
  if (!ten || !v.matKhau) throw new LoiNghiepVu("Vui lòng nhập tên đăng nhập và mật khẩu.");
  if (await dangBiKhoaTam(null, ten, v.ip)) throw new LoiNghiepVu(LOI_KHOA_TAM);

  const q = await giaoDich({ cheDo: "KHONG" }, async (c) => {
    const r = await c.query(
      `SELECT id, mat_khau_bam, kich_hoat, phai_doi_mk, phien_ban FROM quan_tri_he_thong
        WHERE lower(ten_dang_nhap) = lower($1) OR lower(email) = lower($1) ORDER BY (lower(email) = lower($1)) DESC NULLS LAST LIMIT 1`,
      [ten],
    );
    return r.rows[0] as { id: string; mat_khau_bam: string; kich_hoat: boolean; phai_doi_mk: boolean; phien_ban: number } | undefined;
  });
  const dung = q ? await dungMatKhau(q.mat_khau_bam, v.matKhau) : (await soSanhGia(v.matKhau), false);
  if (!q || !dung || !q.kich_hoat) {
    await ghiSai(null, ten, v.ip);
    throw new LoiNghiepVu(LOI_DANG_NHAP);
  }
  const token = await taoPhienQtht(q, v);
  return { token, phaiDoiMk: q.phai_doi_mk };
}

async function taoPhienQtht(q: { id: string; phien_ban: number }, may: ThongTinMay & { lyDo?: string }): Promise<string> {
  const token = taoToken();
  await giaoDich({ cheDo: "HE_THONG", qthtId: String(q.id) }, async (c) => {
    await c.query(
      `INSERT INTO phien_dang_nhap (ma_bam_token, qtht_id, phien_ban_tk, het_han_luc, ip, thiet_bi, qua_google)
       VALUES ($1,$2,$3, now() + make_interval(days => $4), $5, $6, $7)`,
      [bamToken(token), q.id, q.phien_ban, CAU_HINH.phienQtht.toiDaNgay, may.ip || null, may.thietBi?.slice(0, 300) ?? null, may.lyDo === "Google"],
    );
    await ghiNhatKyHeThong(c, { qthtId: String(q.id), hanhDong: "DANG_NHAP", chiTiet: may.lyDo ? { cach: may.lyDo } : undefined, ip: may.ip });
  });
  return token;
}

/** Email này có phải của một Quản trị hệ thống (đang dùng) không. */
export async function laEmailQtht(email: string): Promise<boolean> {
  const e = email.trim().toLowerCase();
  if (!e.includes("@")) return false;
  return giaoDich({ cheDo: "KHONG" }, async (c) =>
    !!(await c.query(`SELECT 1 FROM quan_tri_he_thong WHERE lower(email) = $1 AND kich_hoat`, [e])).rowCount);
}

/** Đăng nhập Quản trị hệ thống bằng Google (email đã được Google xác minh). Trả null nếu email không phải của QTHT. */
export async function dangNhapQthtGoogle(g: { email: string; emailDaXacMinh: boolean }, may: ThongTinMay = {}) {
  if (!g.emailDaXacMinh) return null;
  const q = await giaoDich({ cheDo: "KHONG" }, async (c) =>
    (await c.query(`SELECT id, phien_ban, phai_doi_mk FROM quan_tri_he_thong WHERE lower(email) = lower($1) AND kich_hoat`, [g.email.trim()])).rows[0]);
  if (!q) return null;
  // Đã xác thực bằng Google: không bắt đổi mật khẩu
  return { token: await taoPhienQtht(q, { ...may, lyDo: "Google" }), phaiDoiMk: false };
}

/** Đọc phiên từ mã phiên trong cookie. Trả null nếu phiên không còn hợp lệ (hết hạn, thu hồi, trường/tài khoản bị khóa). */
export async function docPhien(token: string | undefined | null): Promise<PhienTruong | PhienQtht | null> {
  if (!token || token.length > 100) return null;
  const p = await giaoDich({ cheDo: "KHONG" }, async (c) => {
    const r = await c.query(
      `UPDATE phien_dang_nhap p SET hoat_dong_luc = now()
         FROM (SELECT p2.id FROM phien_dang_nhap p2
                 LEFT JOIN truong t ON t.id = p2.truong_id
                WHERE p2.ma_bam_token = $1 AND p2.thu_hoi_luc IS NULL AND p2.het_han_luc > now()
                  AND p2.hoat_dong_luc > now() - make_interval(hours =>
                        CASE WHEN p2.qtht_id IS NULL THEN $2::int ELSE $3::int END)
                  AND (p2.qtht_id IS NOT NULL OR t.trang_thai = 'HOAT_DONG')) x
        WHERE p.id = x.id
       RETURNING p.id, p.truong_id, p.nguoi_dung_id, p.qtht_id, p.phien_ban_tk, p.qua_google`,
      [bamToken(token), CAU_HINH.phien.khongHoatDongGio, CAU_HINH.phienQtht.khongHoatDongGio],
    );
    return r.rows[0] as
      | { id: string; truong_id: string | null; nguoi_dung_id: string | null; qtht_id: string | null; phien_ban_tk: number; qua_google: boolean }
      | undefined;
  });
  if (!p) return null;

  if (p.qtht_id) {
    return giaoDich({ cheDo: "HE_THONG", qthtId: String(p.qtht_id) }, async (c) => {
      const r = await c.query(
        `SELECT id, ten_dang_nhap, ho_ten, kich_hoat, phai_doi_mk, phien_ban FROM quan_tri_he_thong WHERE id = $1`,
        [p.qtht_id],
      );
      const q = r.rows[0];
      if (!q || !q.kich_hoat || q.phien_ban !== p.phien_ban_tk) return null;
      return {
        loai: "HE_THONG" as const,
        phienId: String(p.id),
        qtht: { id: String(q.id), tenDangNhap: q.ten_dang_nhap, hoTen: q.ho_ten, phaiDoiMk: q.phai_doi_mk && !p.qua_google },
      };
    });
  }

  const nc = { cheDo: "TRUONG" as const, truongId: String(p.truong_id), nguoiDungId: String(p.nguoi_dung_id) };
  return giaoDich(nc, async (c) => {
    const r = await c.query(
      `SELECT n.id, n.ten_dang_nhap, n.ho_ten, n.kich_hoat, n.phai_doi_mk, n.phien_ban,
              t.id AS truong_id, t.ma, t.ten AS ten_truong, t.la_gia_lap
         FROM nguoi_dung n JOIN truong t ON t.id = n.truong_id WHERE n.id = $1`,
      [p.nguoi_dung_id],
    );
    const n = r.rows[0];
    if (!n || !n.kich_hoat || n.phien_ban !== p.phien_ban_tk) return null;
    const vt = await c.query(
      `SELECT v.vai_tro, v.lop_id, l.ten AS ten_lop FROM vai_tro_nguoi_dung v LEFT JOIN lop l ON l.id = v.lop_id
        WHERE v.nguoi_dung_id = $1 AND v.thu_hoi_luc IS NULL
          AND NOT EXISTS (SELECT 1 FROM nhiem_vu_nguoi nv WHERE nv.vai_tro_id = v.id
                            AND ((nv.tu_ngay IS NOT NULL AND nv.tu_ngay > (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)
                              OR (nv.den_ngay IS NOT NULL AND nv.den_ngay < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)))
        ORDER BY v.vai_tro`,
      [n.id],
    );
    const nh = await c.query(`SELECT id, ten, che_do_cham FROM nam_hoc WHERE hien_tai LIMIT 1`);
    return {
      loai: "TRUONG" as const,
      phienId: String(p.id),
      truong: { id: String(n.truong_id), ma: n.ma, ten: n.ten_truong, laGiaLap: n.la_gia_lap },
      nguoiDung: { id: String(n.id), tenDangNhap: n.ten_dang_nhap, hoTen: n.ho_ten, phaiDoiMk: n.phai_doi_mk && !p.qua_google },
      vaiTro: vt.rows.map((x) => ({ vaiTro: x.vai_tro, lopId: x.lop_id ? String(x.lop_id) : null, tenLop: x.ten_lop })),
      namHoc: nh.rows[0] ? { id: String(nh.rows[0].id), ten: nh.rows[0].ten, cheDoCham: nh.rows[0].che_do_cham } : null,
    };
  });
}

export async function dangXuat(token: string | undefined | null, moiThietBi = false, ip?: string | null) {
  if (!token) return;
  const phien = (await giaoDich({ cheDo: "KHONG" }, (c) => c.query(
    `SELECT p.truong_id, p.nguoi_dung_id, p.qtht_id FROM phien_dang_nhap p WHERE p.ma_bam_token = $1 AND p.thu_hoi_luc IS NULL`,
    [bamToken(token)]))).rows[0];
  await giaoDich({ cheDo: "KHONG" }, async (c) => {
    if (moiThietBi) {
      await c.query(
        `UPDATE phien_dang_nhap p SET thu_hoi_luc = now()
           FROM phien_dang_nhap g
          WHERE g.ma_bam_token = $1 AND p.thu_hoi_luc IS NULL
            AND ((g.nguoi_dung_id IS NOT NULL AND p.nguoi_dung_id = g.nguoi_dung_id AND p.truong_id = g.truong_id)
              OR (g.qtht_id IS NOT NULL AND p.qtht_id = g.qtht_id))`,
        [bamToken(token)],
      );
    } else {
      await c.query(`UPDATE phien_dang_nhap SET thu_hoi_luc = now() WHERE ma_bam_token = $1 AND thu_hoi_luc IS NULL`, [bamToken(token)]);
    }
  });
  // Ghi nhật ký đăng xuất (không chặn đăng xuất nếu ghi nhật ký lỗi)
  try {
    if (phien?.nguoi_dung_id) {
      const truongId = String(phien.truong_id), nguoiDungId = String(phien.nguoi_dung_id);
      await giaoDich({ cheDo: "TRUONG", truongId, nguoiDungId }, async (c) => {
        const hoTen = (await c.query(`SELECT ho_ten FROM nguoi_dung WHERE id = $1`, [nguoiDungId])).rows[0]?.ho_ten ?? null;
        await ghiLichSu(c, { truongId, nguoiDungId, hoTen, ip }, { bang: "nguoi_dung", banGhiId: nguoiDungId, hanhDong: "DANG_XUAT", lyDo: moiThietBi ? "Đăng xuất mọi thiết bị" : null });
      });
    } else if (phien?.qtht_id) {
      await giaoDich({ cheDo: "HE_THONG", qthtId: String(phien.qtht_id) }, (c) => ghiNhatKyHeThong(c, { qthtId: String(phien.qtht_id), hanhDong: "DANG_XUAT", ip }));
    }
  } catch (e) {
    console.error("Không ghi được nhật ký đăng xuất", e);
  }
}

/** Thu hồi mọi phiên của một tài khoản trường (khóa, đặt lại mật khẩu, đổi mật khẩu). */
export async function thuHoiPhienNguoiDung(
  c: import("pg").PoolClient,
  truongId: string,
  nguoiDungId: string,
  truPhienId?: string,
) {
  await c.query(
    `UPDATE phien_dang_nhap SET thu_hoi_luc = now()
      WHERE truong_id = $1 AND nguoi_dung_id = $2 AND thu_hoi_luc IS NULL AND ($3::bigint IS NULL OR id <> $3::bigint)`,
    [truongId, nguoiDungId, truPhienId ?? null],
  );
}

/** Đổi mật khẩu của chính mình. Tăng phiên bản tài khoản và thu hồi MỌI phiên (kể cả phiên hiện tại);
 *  lớp giao diện đăng nhập lại ngay bằng mật khẩu mới để tạo phiên mới cho thiết bị đang dùng. */
export async function doiMatKhau(phien: PhienTruong | PhienQtht, v: { matKhauCu: string; matKhauMoi: string; ip?: string | null }) {
  if (phien.loai === "HE_THONG") {
    const q = phien.qtht;
    kiemTraMatKhauMoi(v.matKhauMoi, q.tenDangNhap);
    await giaoDich({ cheDo: "HE_THONG", qthtId: q.id }, async (c) => {
      const r = await c.query(`SELECT mat_khau_bam FROM quan_tri_he_thong WHERE id = $1 FOR UPDATE`, [q.id]);
      if (!(await dungMatKhau(r.rows[0].mat_khau_bam, v.matKhauCu))) throw new LoiNghiepVu("Mật khẩu hiện tại không đúng.");
      if (v.matKhauCu === v.matKhauMoi) throw new LoiNghiepVu("Mật khẩu mới phải khác mật khẩu hiện tại.");
      const u = await c.query(
        `UPDATE quan_tri_he_thong SET mat_khau_bam = $2, phai_doi_mk = false, phien_ban = phien_ban + 1 WHERE id = $1 RETURNING phien_ban`,
        [q.id, await bamMatKhau(v.matKhauMoi)],
      );
      await c.query(`UPDATE phien_dang_nhap SET thu_hoi_luc = now() WHERE qtht_id = $1 AND thu_hoi_luc IS NULL`, [q.id]);
      await ghiNhatKyHeThong(c, { qthtId: q.id, hanhDong: "DOI_MAT_KHAU", ip: v.ip, chiTiet: { phien_ban: u.rows[0].phien_ban } });
    });
    return;
  }
  const nd = phien.nguoiDung;
  kiemTraMatKhauMoi(v.matKhauMoi, nd.tenDangNhap);
  await giaoDich({ cheDo: "TRUONG", truongId: phien.truong.id, nguoiDungId: nd.id }, async (c) => {
    const r = await c.query(`SELECT mat_khau_bam FROM nguoi_dung WHERE id = $1 FOR UPDATE`, [nd.id]);
    if (!(await dungMatKhau(r.rows[0].mat_khau_bam, v.matKhauCu))) throw new LoiNghiepVu("Mật khẩu hiện tại không đúng.");
    if (v.matKhauCu === v.matKhauMoi) throw new LoiNghiepVu("Mật khẩu mới phải khác mật khẩu hiện tại.");
    await c.query(
      `UPDATE nguoi_dung SET mat_khau_bam = $2, phai_doi_mk = false, phien_ban = phien_ban + 1, sua_luc = now() WHERE id = $1`,
      [nd.id, await bamMatKhau(v.matKhauMoi)],
    );
    await thuHoiPhienNguoiDung(c, phien.truong.id, nd.id);
    await ghiLichSu(c, { truongId: phien.truong.id, nguoiDungId: nd.id, hoTen: nd.hoTen, ip: v.ip },
      { bang: "nguoi_dung", banGhiId: nd.id, hanhDong: "DOI_MAT_KHAU" });
  });
}
