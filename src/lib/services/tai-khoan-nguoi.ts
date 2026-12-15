// Tài khoản gắn với người thật (giáo viên / học sinh) và nhiệm vụ có thời hạn.
// - Tên đăng nhập tự sinh từ họ tên: c3mq.nguyenvanan (trùng thì thêm 2, 3…), sửa được trước khi tạo.
// - Mật khẩu ban đầu = mật khẩu mặc định của trường <mã>@<năm>, bắt đổi ở lần đăng nhập đầu.
//   Không lưu mật khẩu dạng chữ: chỉ đánh dấu nguoi_dung.mk_mac_dinh (tự về false khi mật khẩu đổi).
// - Gán nhiệm vụ → tự tạo tài khoản (nếu chưa có) và cấp đúng vai trò; hết "Đến ngày" thì vai trò hết hiệu lực.
import type { PoolClient } from "pg";
import ExcelJS from "exceljs";
import { z } from "zod";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { bamMatKhau, dungMatKhau } from "@/lib/auth/mat-khau";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, coVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { ID, TEN_DANG_NHAP, kiemTra } from "@/lib/services/kiem-tra";
import { ganTienTo, ganVaiTroTrongGd } from "@/lib/services/tai-khoan";
import { SUA_TCD, XEM_TCD, lopCuaToi, tenChucVu, type ChucVu } from "@/lib/services/to-chuc-doan";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { homNayVN, ngayVN, soSanhHoTen } from "@/lib/dinh-dang";
import { TEN_VAI_TRO, type VaiTro } from "@/lib/vai-tro";

export type LoaiNguoi = "GV" | "HS";

/** Mật khẩu mặc định của trường: "c3mq@2026" (năm theo giờ Việt Nam). */
export function matKhauMacDinh(maTruong: string, nam = Number(homNayVN().slice(0, 4))): string {
  return `${maTruong.toLowerCase()}@${nam}`;
}

// ================= Tạo tài khoản cho một giáo viên / học sinh =================

type Nguoi = { id: string; hoTen: string; cccd: string | null; nguoiDungId: string | null; lopId: string | null; tenLop: string | null };

async function layNguoi(c: PoolClient, p: PhienTruong, loai: LoaiNguoi, nguoiId: string, khoa = false): Promise<Nguoi> {
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại.");
  const id = kiemTra(ID, nguoiId);
  const r = loai === "GV"
    ? await c.query(`SELECT id, ho_ten, cccd, nguoi_dung_id, NULL AS lop_id, NULL AS ten_lop FROM giao_vien WHERE id = $1 AND nam_hoc_id = $2 ${khoa ? "FOR UPDATE" : ""}`, [id, p.namHoc.id])
    : await c.query(`SELECT h.id, h.ho_ten, h.cccd, h.nguoi_dung_id, h.lop_id, l.ten AS ten_lop FROM hoc_sinh h JOIN lop l ON l.id = h.lop_id
                      WHERE h.id = $1 AND h.nam_hoc_id = $2 ${khoa ? "FOR UPDATE OF h" : ""}`, [id, p.namHoc.id]);
  const x = r.rows[0];
  if (!x) throw new LoiNghiepVu(loai === "GV" ? "Không tìm thấy giáo viên trong năm học hiện tại." : "Không tìm thấy học sinh trong năm học hiện tại.");
  return { id, hoTen: x.ho_ten, cccd: x.cccd ?? null, nguoiDungId: x.nguoi_dung_id ? String(x.nguoi_dung_id) : null, lopId: x.lop_id ? String(x.lop_id) : null, tenLop: x.ten_lop };
}

/**
 * Bảo đảm người này có tài khoản (trong giao dịch đang mở). Đã có thì trả lại tài khoản cũ.
 * tenDangNhap bỏ trống = <mã trường>.<CCCD> (bắt buộc có CCCD); gõ tay mà trùng thì báo lỗi.
 */
export async function damBaoTaiKhoanNguoiTrongGd(
  c: PoolClient, p: PhienTruong, v: { loai: LoaiNguoi; nguoiId: string; tenDangNhap?: string | null }, ip?: string | null,
): Promise<{ nguoiDungId: string; tenDangNhap: string; matKhau: string | null; nguoi: Nguoi }> {
  const nguoi = await layNguoi(c, p, v.loai, v.nguoiId, true);
  if (nguoi.nguoiDungId) {
    const t = (await c.query(`SELECT ten_dang_nhap FROM nguoi_dung WHERE id = $1`, [nguoi.nguoiDungId])).rows[0];
    return { nguoiDungId: nguoi.nguoiDungId, tenDangNhap: t?.ten_dang_nhap ?? "", matKhau: null, nguoi };
  }
  const tienTo = p.truong.ma.toLowerCase();
  let ten: string;
  const go = v.tenDangNhap?.trim();
  if (go) {
    ten = ganTienTo(p.truong.ma, kiemTra(TEN_DANG_NHAP, go));
    if ((await c.query(`SELECT 1 FROM nguoi_dung WHERE lower(ten_dang_nhap) = lower($1)`, [ten])).rowCount)
      throw new LoiNghiepVu(`Tên đăng nhập "${ten}" đã có người dùng. Hãy sửa lại.`);
  } else {
    if (!nguoi.cccd) throw new LoiNghiepVu(`${nguoi.hoTen} chưa có CCCD. Hãy nhập CCCD ở danh sách ${v.loai === "GV" ? "giáo viên" : "học sinh"} trước.`);
    ten = `${tienTo}.${nguoi.cccd}`;
    if ((await c.query(`SELECT 1 FROM nguoi_dung WHERE lower(ten_dang_nhap) = lower($1)`, [ten])).rowCount)
      throw new LoiNghiepVu(`Tên đăng nhập "${ten}" đã có người dùng.`);
  }
  const matKhau = matKhauMacDinh(p.truong.ma);
  const r = await c.query(
    `INSERT INTO nguoi_dung (truong_id, ten_dang_nhap, ho_ten, mat_khau_bam, phai_doi_mk, mk_mac_dinh) VALUES ($1,$2,$3,$4,true,true) RETURNING id`,
    [p.truong.id, ten, nguoi.hoTen, await bamMatKhau(matKhau)],
  );
  const nguoiDungId = String(r.rows[0].id);
  await c.query(`UPDATE ${v.loai === "GV" ? "giao_vien" : "hoc_sinh"} SET nguoi_dung_id = $2 WHERE id = $1`, [nguoi.id, nguoiDungId]);
  await ghiLichSu(c, nguoiThucHien(p, p.vaiTro[0]?.vaiTro ?? "QUAN_TRI_TRUONG", ip), {
    bang: "nguoi_dung", banGhiId: nguoiDungId, hanhDong: "THEM",
    moi: { tenDangNhap: ten, hoTen: nguoi.hoTen, giaoVienId: v.loai === "GV" ? nguoi.id : undefined, hocSinhId: v.loai === "HS" ? nguoi.id : undefined },
  });
  return { nguoiDungId, tenDangNhap: ten, matKhau, nguoi: { ...nguoi, nguoiDungId } };
}

/** Quản trị trường tạo tài khoản cho một giáo viên / học sinh có trong danh sách, kèm vai trò. */
export async function taoTaiKhoanChoNguoi(
  p: PhienTruong,
  v: { loai: LoaiNguoi; nguoiId: string; tenDangNhap?: string; vaiTro: string[]; lopId?: string | null },
  ip?: string | null,
) {
  const vtDung = batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  return giaoDich(nguCanh(p), async (c) => {
    const tk = await damBaoTaiKhoanNguoiTrongGd(c, p, v, ip);
    if (!tk.matKhau) throw new LoiNghiepVu(`${tk.nguoi.hoTen} đã có tài khoản ${tk.tenDangNhap}.`);
    for (const vt of [...new Set(v.vaiTro)]) {
      const lop = vt === "CAN_BO_LOP" && !v.lopId ? tk.nguoi.lopId : v.lopId ?? null;
      const id = await ganVaiTroTrongGd(c, p, tk.nguoiDungId, kiemTra(z.enum(Object.keys(TEN_VAI_TRO) as [VaiTro, ...VaiTro[]], { error: "Vai trò không hợp lệ." }), vt), lop);
      await ghiLichSu(c, nguoiThucHien(p, vtDung, ip), {
        bang: "vai_tro_nguoi_dung", banGhiId: id, hanhDong: "DOI_QUYEN", moi: { nguoiDungId: tk.nguoiDungId, vaiTro: vt, lopId: lop, thaoTac: "GAN" },
      });
    }
    return { tenDangNhap: tk.tenDangNhap, matKhau: tk.matKhau, hoTen: tk.nguoi.hoTen };
  });
}

export type NguoiChon = { id: string; hoTen: string; cccd: string | null; ghiChu: string | null; lopId: string | null; tenDangNhap: string | null };

/** Danh sách giáo viên, học sinh (kèm tài khoản đã có) để chọn khi tạo tài khoản / giao nhiệm vụ. */
export async function nguoiDeChon(p: PhienTruong): Promise<{ giaoVien: NguoiChon[]; hocSinh: NguoiChon[] }> {
  batBuocVaiTro(p, "QUAN_TRI_TRUONG", ...SUA_TCD);
  if (!p.namHoc) return { giaoVien: [], hocSinh: [] };
  return giaoDich(nguCanh(p), async (c) => {
    const g = await c.query(
      `SELECT g.id, g.ho_ten, g.cccd, g.mon, n.ten_dang_nhap FROM giao_vien g LEFT JOIN nguoi_dung n ON n.id = g.nguoi_dung_id
        WHERE g.nam_hoc_id = $1 AND g.dang_dung`, [p.namHoc!.id]);
    const h = await c.query(
      `SELECT h.id, h.ho_ten, h.cccd, h.lop_id, n.ten_dang_nhap FROM hoc_sinh h LEFT JOIN nguoi_dung n ON n.id = h.nguoi_dung_id
        WHERE h.nam_hoc_id = $1 AND h.dang_dung`, [p.namHoc!.id]);
    return {
      giaoVien: g.rows.map((x) => ({ id: String(x.id), hoTen: x.ho_ten, cccd: x.cccd ?? null, ghiChu: x.mon, lopId: null, tenDangNhap: x.ten_dang_nhap }))
        .sort((a, b) => soSanhHoTen(a.hoTen, b.hoTen)),
      hocSinh: h.rows.map((x) => ({ id: String(x.id), hoTen: x.ho_ten, cccd: x.cccd ?? null, ghiChu: null, lopId: String(x.lop_id), tenDangNhap: x.ten_dang_nhap }))
        .sort((a, b) => soSanhHoTen(a.hoTen, b.hoTen)),
    };
  });
}

// ================= Nhiệm vụ =================
export const NHIEM_VU = ["CO_DO", "CAN_BO_LOP", "GVCN", "PHU_TRACH", "DOAN_TRUONG", "BGH", "QUAN_TRI_TRUONG", "KHAC"] as const;
export type LoaiNhiemVu = (typeof NHIEM_VU)[number];
export const TEN_NHIEM_VU: Record<LoaiNhiemVu, string> = {
  CO_DO: "Cờ đỏ (chấm lớp)",
  CAN_BO_LOP: "Cán bộ lớp (xem kết quả lớp mình)",
  GVCN: "Giáo viên chủ nhiệm",
  PHU_TRACH: "Phụ trách thi đua",
  DOAN_TRUONG: "Đoàn trường (Thường trực)",
  BGH: "Ban Giám hiệu",
  QUAN_TRI_TRUONG: "Quản trị phần mềm",
  KHAC: "Nhiệm vụ khác",
};
/** Nhiệm vụ chỉ dành cho học sinh / chỉ cho giáo viên. */
export const NV_CHI_HS: LoaiNhiemVu[] = ["CO_DO", "CAN_BO_LOP"];
export const NV_CHI_GV: LoaiNhiemVu[] = ["GVCN", "PHU_TRACH", "BGH", "QUAN_TRI_TRUONG"];

const NGAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ (dd/mm/yyyy).")
  .refine((s) => !Number.isNaN(Date.parse(s + "T00:00:00Z")), "Ngày không hợp lệ (dd/mm/yyyy).");

export type NhiemVuNguoi = {
  id: string; loai: LoaiNhiemVu; ten: string; loaiNguoi: LoaiNguoi; nguoiId: string; hoTen: string; tenLop: string | null;
  tuNgay: string | null; denNgay: string | null; ghiChu: string | null; tenDangNhap: string | null; hetHan: boolean;
};

export function tenNhiemVu(loai: LoaiNhiemVu, tenKhac: string | null, tenLop: string | null): string {
  if (loai === "KHAC") return tenKhac ?? "Khác";
  if (loai === "GVCN") return `GVCN ${tenLop ?? ""}`.trim();
  if (loai === "CO_DO") return "Cờ đỏ";
  if (loai === "CAN_BO_LOP") return `Cán bộ lớp ${tenLop ?? ""}`.trim();
  return TEN_NHIEM_VU[loai].replace(/ \(.*\)$/, "");
}

/** Giao nhiệm vụ cho một giáo viên / học sinh: tự tạo tài khoản mặc định (nếu chưa có) và cấp vai trò tương ứng. */
export async function giaoNhiemVuNguoi(
  p: PhienTruong,
  v: { loai: LoaiNguoi; nguoiId: string; nhiemVu: string; tenKhac?: string; tuNgay?: string; denNgay?: string; ghiChu?: string },
  ip?: string | null,
): Promise<{ hoTen: string; tenDangNhap: string; matKhau: string | null }> {
  const vtDung = batBuocVaiTro(p, ...SUA_TCD);
  const nv = kiemTra(z.enum(NHIEM_VU, { error: "Nhiệm vụ không hợp lệ." }), v.nhiemVu);
  if (nv === "QUAN_TRI_TRUONG" && !coVaiTro(p, "QUAN_TRI_TRUONG")) throw new LoiNghiepVu("Chỉ Quản trị trường được giao nhiệm vụ Quản trị phần mềm.");
  if (v.loai === "GV" && NV_CHI_HS.includes(nv)) throw new LoiNghiepVu(`${TEN_NHIEM_VU[nv]} chỉ giao cho học sinh.`);
  if (v.loai === "HS" && NV_CHI_GV.includes(nv)) throw new LoiNghiepVu(`${TEN_NHIEM_VU[nv]} chỉ giao cho giáo viên.`);
  const tenKhac = nv === "KHAC" ? kiemTra(z.string().trim().min(1, "Hãy gõ tên nhiệm vụ.").max(200, "Tên nhiệm vụ quá dài."), v.tenKhac ?? "") : null;
  const tuNgay = v.tuNgay?.trim() ? kiemTra(NGAY, v.tuNgay.trim()) : null;
  const denNgay = v.denNgay?.trim() ? kiemTra(NGAY, v.denNgay.trim()) : null;
  if (tuNgay && denNgay && tuNgay > denNgay) throw new LoiNghiepVu("Từ ngày phải trước Đến ngày.");
  const ghiChu = v.ghiChu?.trim() ? kiemTra(z.string().max(500, "Ghi chú quá dài."), v.ghiChu.trim()) : null;

  return giaoDich(nguCanh(p), async (c) => {
    const tk = await damBaoTaiKhoanNguoiTrongGd(c, p, { loai: v.loai, nguoiId: v.nguoiId }, ip);
    const ng = tk.nguoi;
    let lopId: string | null = null;
    if (nv === "CAN_BO_LOP" || nv === "CO_DO") lopId = ng.lopId;
    if (nv === "GVCN") {
      const r = await c.query(`SELECT lop_id FROM phan_cong_gv WHERE giao_vien_id = $1 AND loai = 'CHU_NHIEM'`, [ng.id]);
      if (!r.rows[0]) throw new LoiNghiepVu(`${ng.hoTen} chưa được đặt làm chủ nhiệm lớp nào (Cấu hình › Giáo viên).`);
      lopId = String(r.rows[0].lop_id);
    }
    let vaiTroId: string | null = null, taoVaiTro = false, coDoId: string | null = null;
    if (nv !== "KHAC") {
      const vt: VaiTro = nv;
      const lopVt = vt === "GVCN" || vt === "CAN_BO_LOP" ? lopId : null;
      const cu = await c.query(
        `SELECT id FROM vai_tro_nguoi_dung WHERE nguoi_dung_id = $1 AND vai_tro = $2 AND lop_id IS NOT DISTINCT FROM $3 AND thu_hoi_luc IS NULL`,
        [tk.nguoiDungId, vt, lopVt]);
      if (cu.rows[0]) vaiTroId = String(cu.rows[0].id);
      else {
        if (vt === "GVCN") {
          const khac = await c.query(
            `SELECT n.ho_ten FROM vai_tro_nguoi_dung v JOIN nguoi_dung n ON n.id = v.nguoi_dung_id
              WHERE v.vai_tro = 'GVCN' AND v.lop_id = $1 AND v.thu_hoi_luc IS NULL`, [lopVt]);
          if (khac.rows[0]) throw new LoiNghiepVu(`Lớp này đang có tài khoản GVCN của ${khac.rows[0].ho_ten}. Thu hồi vai trò đó trước (Quản trị › Tài khoản).`);
        }
        vaiTroId = await ganVaiTroTrongGd(c, p, tk.nguoiDungId, vt, lopVt);
        taoVaiTro = true;
      }
      if (nv === "CO_DO") {
        const cd = await c.query(`SELECT id FROM co_do WHERE lop_id = $1 AND nguoi_dung_id = $2`, [lopId, tk.nguoiDungId]);
        if (cd.rows[0]) {
          coDoId = String(cd.rows[0].id);
          await c.query(`UPDATE co_do SET dang_dung = true WHERE id = $1`, [coDoId]);
        } else {
          coDoId = String((await c.query(
            `INSERT INTO co_do (truong_id, nam_hoc_id, lop_id, ho_ten, nguoi_dung_id) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
            [p.truong.id, p.namHoc!.id, lopId, ng.hoTen, tk.nguoiDungId])).rows[0].id);
        }
      }
    }
    const cot = v.loai === "GV" ? "giao_vien_id" : "hoc_sinh_id";
    const r = await c.query(
      `INSERT INTO nhiem_vu_nguoi (truong_id, nam_hoc_id, ${cot}, loai, ten_khac, lop_id, tu_ngay, den_ngay, ghi_chu, vai_tro_id, tao_vai_tro, co_do_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [p.truong.id, p.namHoc!.id, ng.id, nv, tenKhac, lopId, tuNgay, denNgay, ghiChu, vaiTroId, taoVaiTro, coDoId]);
    await ghiLichSu(c, nguoiThucHien(p, vtDung, ip), {
      bang: "nhiem_vu_nguoi", banGhiId: String(r.rows[0].id), hanhDong: "THEM",
      moi: { hoTen: ng.hoTen, nhiemVu: tenNhiemVu(nv, tenKhac, ng.tenLop), tuNgay, denNgay, tenDangNhap: tk.tenDangNhap },
    });
    return { hoTen: ng.hoTen, tenDangNhap: tk.tenDangNhap, matKhau: tk.matKhau };
  });
}

/** Bỏ một nhiệm vụ. Vai trò do nhiệm vụ này cấp thì thu hồi (nếu không còn nhiệm vụ khác dùng); tài khoản vẫn giữ. */
export async function boNhiemVuNguoi(p: PhienTruong, id: string, ip?: string | null) {
  const vtDung = batBuocVaiTro(p, ...SUA_TCD);
  kiemTra(ID, id);
  await giaoDich(nguCanh(p), async (c) => {
    const nv = (await c.query(`DELETE FROM nhiem_vu_nguoi WHERE id = $1 RETURNING *`, [id])).rows[0];
    if (!nv) throw new LoiNghiepVu("Không tìm thấy nhiệm vụ.");
    if (nv.loai === "QUAN_TRI_TRUONG" && !coVaiTro(p, "QUAN_TRI_TRUONG")) throw new LoiNghiepVu("Chỉ Quản trị trường được bỏ nhiệm vụ này.");
    if (nv.vai_tro_id && nv.tao_vai_tro) {
      const con = await c.query(`SELECT 1 FROM nhiem_vu_nguoi WHERE vai_tro_id = $1`, [nv.vai_tro_id]);
      if (!con.rowCount) {
        const v = (await c.query(`SELECT nguoi_dung_id, vai_tro FROM vai_tro_nguoi_dung WHERE id = $1 AND thu_hoi_luc IS NULL`, [nv.vai_tro_id])).rows[0];
        if (v?.vai_tro === "QUAN_TRI_TRUONG" && String(v.nguoi_dung_id) === p.nguoiDung.id)
          throw new LoiNghiepVu("Không thể tự bỏ quyền Quản trị của chính mình.");
        await c.query(`UPDATE vai_tro_nguoi_dung SET thu_hoi_luc = now() WHERE id = $1 AND thu_hoi_luc IS NULL`, [nv.vai_tro_id]);
      }
    }
    if (nv.co_do_id && !(await c.query(`SELECT 1 FROM nhiem_vu_nguoi WHERE co_do_id = $1`, [nv.co_do_id])).rowCount) {
      await c.query(`UPDATE co_do SET dang_dung = false WHERE id = $1`, [nv.co_do_id]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vtDung, ip), {
      bang: "nhiem_vu_nguoi", banGhiId: id, hanhDong: "HUY",
      cu: { loai: nv.loai, tenKhac: nv.ten_khac, giaoVienId: nv.giao_vien_id, hocSinhId: nv.hoc_sinh_id },
    });
  });
}

async function docNhiemVu(c: PoolClient, namHocId: string): Promise<NhiemVuNguoi[]> {
  const hom = homNayVN();
  const r = await c.query(
    `SELECT nv.id, nv.loai, nv.ten_khac, nv.giao_vien_id, nv.hoc_sinh_id, to_char(nv.tu_ngay,'YYYY-MM-DD') AS tu, to_char(nv.den_ngay,'YYYY-MM-DD') AS den,
            nv.ghi_chu, coalesce(g.ho_ten, h.ho_ten) AS ho_ten, coalesce(lv.ten, lh.ten) AS ten_lop, lh.ten AS lop_hs,
            n.ten_dang_nhap, lh.khoi, length(lh.ten) AS dai
       FROM nhiem_vu_nguoi nv
       LEFT JOIN giao_vien g ON g.id = nv.giao_vien_id
       LEFT JOIN hoc_sinh h ON h.id = nv.hoc_sinh_id
       LEFT JOIN lop lh ON lh.id = h.lop_id
       LEFT JOIN lop lv ON lv.id = nv.lop_id
       LEFT JOIN nguoi_dung n ON n.id = coalesce(g.nguoi_dung_id, h.nguoi_dung_id)
      WHERE nv.nam_hoc_id = $1`, [namHocId]);
  return r.rows
    .sort((a, b) => NHIEM_VU.indexOf(a.loai) - NHIEM_VU.indexOf(b.loai) || (a.khoi ?? 0) - (b.khoi ?? 0) || (a.dai ?? 0) - (b.dai ?? 0)
      || String(a.lop_hs ?? "").localeCompare(String(b.lop_hs ?? "")) || soSanhHoTen(a.ho_ten, b.ho_ten))
    .map((x) => ({
      id: String(x.id), loai: x.loai, ten: tenNhiemVu(x.loai, x.ten_khac, x.ten_lop),
      loaiNguoi: x.giao_vien_id ? "GV" : "HS", nguoiId: String(x.giao_vien_id ?? x.hoc_sinh_id), hoTen: x.ho_ten, tenLop: x.lop_hs,
      tuNgay: x.tu, denNgay: x.den, ghiChu: x.ghi_chu, tenDangNhap: x.ten_dang_nhap,
      hetHan: (!!x.den && x.den < hom) || (!!x.tu && x.tu > hom),
    }));
}

export async function danhSachNhiemVuNguoi(p: PhienTruong): Promise<NhiemVuNguoi[]> {
  batBuocVaiTro(p, ...XEM_TCD);
  if (!p.namHoc) return [];
  const pham = await lopCuaToi(p);
  const ds = await giaoDich(nguCanh(p), (c) => docNhiemVu(c, p.namHoc!.id));
  if (!pham) return ds;
  // GVCN, cờ đỏ, cán bộ lớp: nhiệm vụ của lớp mình + nhiệm vụ cấp Đoàn trường.
  const tenLop = new Set<string>();
  const lopTen = await giaoDich(nguCanh(p), (c) => c.query(`SELECT ten FROM lop WHERE id = ANY($1)`, [[...pham]]));
  for (const x of lopTen.rows) tenLop.add(x.ten);
  return ds.filter((n) => (n.tenLop && tenLop.has(n.tenLop)) || n.loai === "DOAN_TRUONG" || n.loai === "PHU_TRACH");
}

// ================= Xuất danh sách tài khoản =================
const AN_MK = "********";

/** Excel danh sách tài khoản: STT, Họ tên, Ngày sinh, Giới tính, Lớp, Tên tài khoản, Mật khẩu mặc định (* nếu đã đổi), Chức vụ, Nhiệm vụ, Từ ngày, Đến ngày, Ghi chú. */
export const NHOM_TK = {
  TAT_CA: "Tất cả", BCH: "Ban Chấp hành Đoàn trường", BGH: "Ban Giám hiệu", CO_DO: "Cờ đỏ", CAN_SU: "Ban cán sự lớp", GVCN: "Giáo viên chủ nhiệm",
} as const;
export type NhomTk = keyof typeof NHOM_TK;

/** Tài khoản thuộc nhóm nào: theo chức vụ Đoàn, vai trò đang có hoặc nhiệm vụ đang giao. */
function thuocNhom(nhom: NhomTk, chucVu: string[], vaiTro: string[]): boolean {
  const co = (...a: string[]) => a.some((x) => chucVu.includes(x) || vaiTro.includes(x));
  switch (nhom) {
    case "BCH": return co("BI_THU", "PHO_BI_THU", "UV_BTV", "UV_BCH");
    case "BGH": return co("BGH");
    case "CO_DO": return co("CO_DO");
    case "CAN_SU": return co("LOP_TRUONG", "LOP_PHO", "CAN_BO_LOP") || (co("BI_THU_CD", "PHO_BI_THU_CD") && !vaiTro.includes("GV"));
    case "GVCN": return co("GVCN");
    default: return true;
  }
}

export async function xuatExcelTaiKhoan(p: PhienTruong, nhom: NhomTk = "TAT_CA"): Promise<Buffer> {
  batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const nhId = p.namHoc?.id ?? "0";
  const du = await giaoDich(nguCanh(p), async (c) => {
    // Tài khoản cờ đỏ tạo trước khi có cột mk_mac_dinh: kiểm tra một lần xem còn mật khẩu mặc định không.
    const nghi = await c.query(
      `SELECT id, mat_khau_bam, extract(year FROM tao_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::int AS nam
         FROM nguoi_dung WHERE phai_doi_mk AND NOT mk_mac_dinh LIMIT 300`);
    for (const x of nghi.rows) {
      if (await dungMatKhau(x.mat_khau_bam, matKhauMacDinh(p.truong.ma, x.nam)))
        await c.query(`UPDATE nguoi_dung SET mk_mac_dinh = true WHERE id = $1`, [x.id]);
    }
    const nd = await c.query(
      `SELECT n.id, n.ten_dang_nhap, n.ho_ten, n.kich_hoat, n.mk_mac_dinh,
              extract(year FROM n.tao_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::int AS nam,
              g.id AS gv_id, h.id AS hs_id, to_char(h.ngay_sinh,'YYYY-MM-DD') AS ngay_sinh, h.gioi_tinh, l.ten AS ten_lop, l.khoi, length(l.ten) AS dai
         FROM nguoi_dung n
         LEFT JOIN giao_vien g ON g.nguoi_dung_id = n.id AND g.nam_hoc_id = $1
         LEFT JOIN hoc_sinh h ON h.nguoi_dung_id = n.id AND h.nam_hoc_id = $1
         LEFT JOIN lop l ON l.id = h.lop_id`, [nhId]);
    const cv = await c.query(
      `SELECT cv.chuc_vu, cv.giao_vien_id, cv.hoc_sinh_id, l.ten AS ten_lop FROM chuc_vu_doan cv
         LEFT JOIN hoc_sinh h ON h.id = cv.hoc_sinh_id LEFT JOIN lop l ON l.id = h.lop_id WHERE cv.nam_hoc_id = $1`, [nhId]);
    const vt = await c.query(
      `SELECT v.nguoi_dung_id, v.vai_tro, l.ten AS ten_lop FROM vai_tro_nguoi_dung v LEFT JOIN lop l ON l.id = v.lop_id WHERE v.thu_hoi_luc IS NULL`);
    return { nd: nd.rows, cv: cv.rows, vt: vt.rows, nv: p.namHoc ? await docNhiemVu(c, nhId) : [] };
  });

  const hang = du.nd.map((n) => {
    const loai: LoaiNguoi | null = n.gv_id ? "GV" : n.hs_id ? "HS" : null;
    const nguoiId = String(n.gv_id ?? n.hs_id ?? "");
    const chucVu = du.cv.filter((x) => loai && String(loai === "GV" ? x.giao_vien_id : x.hoc_sinh_id) === nguoiId)
      .map((x) => tenChucVu(x.chuc_vu as ChucVu, loai === "HS" ? x.ten_lop : null));
    const nv = du.nv.filter((x) => loai && x.loaiNguoi === loai && x.nguoiId === nguoiId);
    const vaiTroRieng = nv.length ? [] : du.vt.filter((x) => String(x.nguoi_dung_id) === String(n.id))
      .map((x) => `${TEN_VAI_TRO[x.vai_tro as VaiTro] ?? x.vai_tro}${x.ten_lop ? ` ${x.ten_lop}` : ""}`);
    const ghiChu = [...nv.map((x) => x.ghiChu).filter(Boolean), n.kich_hoat ? "" : "Tài khoản đang bị khóa"].filter(Boolean);
    const maCv = du.cv.filter((x) => loai && String(loai === "GV" ? x.giao_vien_id : x.hoc_sinh_id) === nguoiId).map((x) => String(x.chuc_vu));
    const maVt = [...du.vt.filter((x) => String(x.nguoi_dung_id) === String(n.id)).map((x) => String(x.vai_tro)), ...nv.map((x) => x.loai as string), loai ?? ""];
    return {
      vao: thuocNhom(nhom, maCv, maVt),
      nhom: loai === "GV" ? 0 : loai === "HS" ? 1 : 2, khoi: n.khoi ?? 0, dai: n.dai ?? 0,
      o: [
        n.ho_ten as string, ngayVN(n.ngay_sinh), n.gioi_tinh ?? "", n.ten_lop ?? (loai === "GV" ? "Giáo viên" : ""), n.ten_dang_nhap as string,
        n.mk_mac_dinh ? matKhauMacDinh(p.truong.ma, n.nam) : AN_MK,
        chucVu.join("\n"),
        (nv.length ? nv.map((x) => x.ten) : vaiTroRieng).join("\n"),
        nv.map((x) => ngayVN(x.tuNgay)).join("\n"),
        nv.map((x) => ngayVN(x.denNgay)).join("\n"),
        ghiChu.join("\n"),
      ],
    };
  }).filter((h) => h.vao).sort((a, b) => a.nhom - b.nhom || a.khoi - b.khoi || a.dai - b.dai || String(a.o[3]).localeCompare(String(b.o[3])) || soSanhHoTen(a.o[0], b.o[0]));

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Tài khoản");
  const font = { name: "Times New Roman", size: 13 };
  const tieuDe = ["STT", "Họ tên", "Ngày sinh", "Giới tính", "Lớp", "Tên tài khoản", "Mật khẩu mặc định", "Chức vụ", "Nhiệm vụ", "Từ ngày", "Đến ngày", "Ghi chú"];
  ws.addRow([`DANH SÁCH TÀI KHOẢN${nhom === "TAT_CA" ? "" : ` ${NHOM_TK[nhom].toUpperCase()}`} – ${p.truong.ten.toUpperCase()}`]).font = { ...font, bold: true };
  ws.mergeCells(1, 1, 1, tieuDe.length);
  ws.getCell(1, 1).alignment = { horizontal: "center" };
  ws.addRow([`Mật khẩu mặc định chỉ hiện khi người dùng chưa đổi; đã đổi thì hiện ${AN_MK}. Đăng nhập lần đầu phải đổi mật khẩu.`]).font = { ...font, italic: true };
  ws.mergeCells(2, 1, 2, tieuDe.length);
  const dau = ws.addRow(tieuDe);
  dau.eachCell((o) => {
    o.font = { ...font, bold: true }; o.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    o.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E7FF" } };
  });
  hang.forEach((h, i) => ws.addRow([i + 1, ...h.o]));
  const vien = { style: "thin" as const };
  ws.eachRow((r, so) => {
    if (so < 3) return;
    r.eachCell({ includeEmpty: true }, (o, cot) => {
      if (so > 3) o.font = font;
      o.border = { top: vien, left: vien, bottom: vien, right: vien };
      if (so > 3) o.alignment = { vertical: "top", wrapText: true, horizontal: [1, 3, 4, 5, 10, 11].includes(cot) ? "center" : "left" };
    });
  });
  ws.columns = [6, 26, 13, 10, 9, 26, 20, 28, 26, 13, 13, 26].map((width) => ({ width }));
  ws.views = [{ state: "frozen", ySplit: 3 }];
  ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: tieuDe.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
