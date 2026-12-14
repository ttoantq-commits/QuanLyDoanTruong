// Tự đăng ký trường (bằng email + mật khẩu, hoặc bằng Google).
// Một lần đăng ký tạo: trường, tài khoản "quantri" (Quản trị trường + Phụ trách thi đua), năm học hiện tại,
// thông tin tổ chức Đoàn của năm học đó, và ánh xạ email/Google → tài khoản. Người đăng ký vào thẳng hệ thống.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { capTrenMacDinh } from "@/lib/services/thong-tin-truong";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { bamMatKhau, kiemTraMatKhauMoi } from "@/lib/auth/mat-khau";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { HO_TEN, kiemTra } from "@/lib/services/kiem-tra";
import { dangNhapTruong, taoPhienTruong, type ThongTinMay } from "@/lib/services/xac-thuc";
import { hocKyMacDinh, sinhTuanTrong } from "@/lib/services/nam-hoc";

export const TEN_QUAN_TRI = "quantri";
const SO_LAN_DANG_KY_MOI_IP_MOT_NGAY = 5;

const EMAIL = z.string().trim().toLowerCase().max(254, "Email quá dài.").regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Email không hợp lệ.");
const DANG_KY = z.object({
  hoTen: HO_TEN,
  email: EMAIL,
  maTruong: z.string().trim().regex(/^[A-Za-z0-9_-]{2,30}$/, "Mã trường chỉ gồm chữ không dấu, số, gạch nối; 2–30 ký tự (VD THPTMINHQUANG)."),
  tenTruong: z.string().trim().min(1, "Vui lòng nhập tên trường.").max(200, "Tên trường quá dài."),
  tenDonVi: z.string().trim().min(1, "Vui lòng nhập tên đơn vị Đoàn (VD Đoàn trường THPT Minh Quang).").max(200, "Tên đơn vị quá dài."),
  capTren: z.string().trim().max(200, "Tên cấp trên quá dài."),
  diaDanh: z.string().trim().max(100, "Địa danh quá dài."),
  xaPhuong: z.string().trim().max(100, "Tên xã/phường quá dài.").optional().default(""),
});

export type DangKy = z.input<typeof DANG_KY> & { matKhau?: string; google?: { sub: string } };

/** Năm học hiện tại theo ngày Việt Nam: từ tháng 8 trở đi là năm học mới. */
export function namHocTheoNgay(ngay: string) {
  const y = Number(ngay.slice(0, 4));
  const thang = Number(ngay.slice(5, 7));
  const dau = thang >= 8 ? y : y - 1;
  return { ten: `${dau}-${dau + 1}`, tuNgay: `${dau}-09-05`, denNgay: `${dau + 1}-05-31` };
}
const homNayVN = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export async function dangKyTruong(v: DangKy, may: ThongTinMay = {}): Promise<{ token: string; maTruong: string }> {
  const d = kiemTra(DANG_KY, v);
  if (!v.google) {
    if (!v.matKhau) throw new LoiNghiepVu("Vui lòng đặt mật khẩu.");
    kiemTraMatKhauMoi(v.matKhau, `${d.maTruong.toLowerCase()}.${TEN_QUAN_TRI}`);
  }
  const bam = await bamMatKhau(v.google ? randomBytes(24).toString("base64url") : v.matKhau!);
  const nh = namHocTheoNgay(homNayVN());

  const kq = await giaoDich({ cheDo: "KHONG" }, async (c) => {
    if (may.ip) {
      const n = (await c.query(`SELECT count(*)::int AS n FROM tai_khoan_chu WHERE ip = $1 AND tao_luc > now() - interval '1 day'`, [may.ip])).rows[0].n;
      if (n >= SO_LAN_DANG_KY_MOI_IP_MOT_NGAY) throw new LoiNghiepVu("Đã đăng ký quá nhiều trường từ mạng này hôm nay. Vui lòng thử lại ngày mai.");
    }
    if ((await c.query(`SELECT 1 FROM tai_khoan_chu WHERE lower(email) = $1`, [d.email])).rowCount)
      throw new LoiNghiepVu("Email này đã đăng ký một trường. Hãy đăng nhập bằng email.");
    if ((await c.query(`SELECT 1 FROM truong WHERE lower(ma) = lower($1)`, [d.maTruong])).rowCount)
      throw new LoiNghiepVu("Mã trường đã có người dùng. Hãy chọn mã khác.");

    const truongId = String((await c.query(`INSERT INTO truong (ma, ten) VALUES ($1,$2) RETURNING id`, [d.maTruong.toUpperCase(), d.tenTruong])).rows[0].id);
    // Từ đây thao tác trong phạm vi trường mới (RLS)
    await c.query(`SELECT set_config('app.che_do','TRUONG',true), set_config('app.truong_id',$1,true)`, [truongId]);
    const nd = (await c.query(
      `INSERT INTO nguoi_dung (truong_id, ten_dang_nhap, ho_ten, mat_khau_bam, phai_doi_mk) VALUES ($1,$2,$3,$4,false) RETURNING id, ho_ten, phien_ban`,
      [truongId, `${d.maTruong.toLowerCase()}.${TEN_QUAN_TRI}`, d.hoTen, bam],
    )).rows[0];
    const ndId = String(nd.id);
    await c.query(`SELECT set_config('app.nguoi_dung_id',$1,true)`, [ndId]);
    await c.query(`INSERT INTO vai_tro_nguoi_dung (truong_id, nguoi_dung_id, vai_tro) VALUES ($1,$2,'QUAN_TRI_TRUONG'), ($1,$2,'PHU_TRACH')`, [truongId, ndId]);
    const hk = hocKyMacDinh(nh.tuNgay, nh.denNgay);
    const namHocId = String((await c.query(
      `INSERT INTO nam_hoc (truong_id, ten, tu_ngay, den_ngay, hien_tai, che_do_cham, hk1_tu, hk1_den, hk2_tu, hk2_den)
       VALUES ($1,$2,$3,$4,true,'THEO_TIEU_CHI',$5,$6,$7,$8) RETURNING id`,
      [truongId, nh.ten, nh.tuNgay, nh.denNgay, hk?.hk1Tu ?? null, hk?.hk1Den ?? null, hk?.hk2Tu ?? null, hk?.hk2Den ?? null],
    )).rows[0].id);
    await sinhTuanTrong(c, truongId, namHocId);
    await c.query(
      `INSERT INTO to_chuc (truong_id, nam_hoc_id, ten_don_vi, cap_tren, dia_danh, xa_phuong) VALUES ($1,$2,$3,$4,$5,$6)`,
      [truongId, namHocId, d.tenDonVi, d.capTren || capTrenMacDinh(d.xaPhuong) || null, d.diaDanh || null, d.xaPhuong || null],
    );
    await c.query(`INSERT INTO tai_khoan_chu (email, google_sub, truong_id, nguoi_dung_id, ip) VALUES ($1,$2,$3,$4,$5)`,
      [d.email, v.google?.sub ?? null, truongId, ndId, may.ip || null]);
    await ghiLichSu(c, { truongId, nguoiDungId: ndId, hoTen: d.hoTen, vaiTro: "QUAN_TRI_TRUONG", ip: may.ip }, {
      bang: "truong", banGhiId: truongId, hanhDong: "THEM", lyDo: v.google ? "Tự đăng ký bằng Google" : "Tự đăng ký bằng email",
      moi: { ma: d.maTruong.toUpperCase(), ten: d.tenTruong, email: d.email, namHoc: nh.ten, toChuc: { tenDonVi: d.tenDonVi, capTren: d.capTren, diaDanh: d.diaDanh } },
    });
    return { truongId, nd: { id: ndId, ho_ten: nd.ho_ten, phien_ban: nd.phien_ban } };
  });
  const token = await taoPhienTruong(kq.truongId, kq.nd, may);
  return { token, maTruong: d.maTruong.toUpperCase() };
}

async function timTheoEmail(email: string) {
  return giaoDich({ cheDo: "KHONG" }, async (c) => {
    const r = await c.query(
      `SELECT k.id, k.truong_id, k.nguoi_dung_id, k.google_sub, t.ma, t.trang_thai FROM tai_khoan_chu k JOIN truong t ON t.id = k.truong_id WHERE lower(k.email) = $1`,
      [email],
    );
    return r.rows[0] as { id: string; truong_id: string; nguoi_dung_id: string; google_sub: string | null; ma: string; trang_thai: string } | undefined;
  });
}

/** Email có gắn với một tài khoản trường không. */
export async function coEmailTruong(email: string): Promise<boolean> {
  return !!(await timTheoEmail(email.trim().toLowerCase()));
}

async function tenDangNhapCua(truongId: string, nguoiDungId: string) {
  return giaoDich({ cheDo: "TRUONG", truongId: String(truongId), nguoiDungId: String(nguoiDungId) }, async (c) => {
    const r = await c.query(`SELECT id, ten_dang_nhap, ho_ten, kich_hoat, phien_ban FROM nguoi_dung WHERE id = $1`, [nguoiDungId]);
    return r.rows[0] as { id: string; ten_dang_nhap: string; ho_ten: string; kich_hoat: boolean; phien_ban: number } | undefined;
  });
}

/** Đăng nhập bằng email + mật khẩu: tra email ra (mã trường, tên đăng nhập) rồi dùng đúng đường đăng nhập thường (có khóa tạm). */
export async function dangNhapEmail(v: { email: string; matKhau: string } & ThongTinMay) {
  const email = v.email.trim().toLowerCase();
  const k = email ? await timTheoEmail(email) : undefined;
  const nd = k ? await tenDangNhapCua(k.truong_id, k.nguoi_dung_id) : undefined;
  // Không tìm thấy thì vẫn đi qua dangNhapTruong với mã giả để thời gian trả lời và thông báo lỗi như nhau
  return dangNhapTruong({ maTruong: k?.ma ?? "__khong_co__", tenDangNhap: nd?.ten_dang_nhap ?? email, matKhau: v.matKhau, ip: v.ip, thietBi: v.thietBi });
}

/** Đăng nhập bằng Google. Trả về null nếu chưa có trường nào gắn với tài khoản Google/email này (cần đăng ký). */
export async function dangNhapGoogle(g: { sub: string; email: string; emailDaXacMinh: boolean }, may: ThongTinMay = {}): Promise<string | null> {
  const email = g.email.trim().toLowerCase();
  const k = await giaoDich({ cheDo: "KHONG" }, async (c) => {
    let r = (await c.query(`SELECT k.id, k.truong_id, k.nguoi_dung_id, k.google_sub, t.trang_thai FROM tai_khoan_chu k JOIN truong t ON t.id = k.truong_id WHERE k.google_sub = $1`, [g.sub])).rows[0];
    if (!r && g.emailDaXacMinh) {
      r = (await c.query(`SELECT k.id, k.truong_id, k.nguoi_dung_id, k.google_sub, t.trang_thai FROM tai_khoan_chu k JOIN truong t ON t.id = k.truong_id WHERE lower(k.email) = $1`, [email])).rows[0];
      if (r && r.google_sub && r.google_sub !== g.sub) throw new LoiNghiepVu("Email này đã gắn với một tài khoản Google khác.");
      if (r && !r.google_sub) await c.query(`UPDATE tai_khoan_chu SET google_sub = $2 WHERE id = $1`, [r.id, g.sub]);
    }
    return r as { truong_id: string; nguoi_dung_id: string; trang_thai: string } | undefined;
  });
  if (!k) return null;
  if (k.trang_thai !== "HOAT_DONG") throw new LoiNghiepVu("Trường đang bị khóa. Liên hệ quản trị hệ thống.");
  const nd = await tenDangNhapCua(k.truong_id, k.nguoi_dung_id);
  if (!nd || !nd.kich_hoat) throw new LoiNghiepVu("Tài khoản đang bị khóa.");
  return taoPhienTruong(String(k.truong_id), nd, { ...may, lyDo: "Google" });
}
