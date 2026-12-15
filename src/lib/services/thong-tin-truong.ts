// Thông tin trường và tổ chức Đoàn của năm học hiện tại (Quản trị trường sửa; mọi người trong trường xem).
import { z } from "zod";
import { giaoDich } from "@/lib/db";
import { LoiNghiepVu } from "@/lib/loi";
import { ghiLichSu } from "@/lib/services/nhat-ky";
import { batBuocVaiTro, nguCanh, nguoiThucHien } from "@/lib/services/phan-quyen";
import { kiemTra } from "@/lib/services/kiem-tra";
import type { PhienTruong } from "@/lib/services/xac-thuc";

export type ThongTinTruong = {
  ma: string; tenTruong: string; email: string | null;
  tenDonVi: string; capTren: string; diaDanh: string; xaPhuong: string; biThu: string; hieuTruong: string;
};

/** Địa danh ghi ở dòng ngày tháng của báo cáo: tên xã/phường (bỏ chữ "Xã"/"Phường"), không có thì tỉnh/thành. */
export function diaDanhBaoCao(xaPhuong: string | null | undefined, tinh: string | null | undefined): string {
  const x = (xaPhuong ?? "").trim().replace(/^(xã|phường|thị trấn|đặc khu)\s+/i, "");
  return x || (tinh ?? "").trim();
}

/** Cấp trên mặc định khi để trống: "Đoàn xã …" / "Đoàn phường …" (không còn huyện). */
export function capTrenMacDinh(xaPhuong: string | null | undefined): string {
  const x = (xaPhuong ?? "").trim();
  if (!x) return "";
  return /^(xã|phường|thị trấn|đặc khu)\s/i.test(x) ? `Đoàn ${x[0].toLowerCase()}${x.slice(1)}` : `Đoàn xã ${x}`;
}

const NGAN = z.string().trim().max(200, "Nội dung quá dài.");
const THONG_TIN = z.object({
  tenTruong: z.string().trim().min(1, "Vui lòng nhập tên trường.").max(200, "Tên trường quá dài."),
  tenDonVi: z.string().trim().min(1, "Vui lòng nhập tên đơn vị Đoàn.").max(200, "Tên đơn vị quá dài."),
  capTren: NGAN, diaDanh: z.string().trim().max(100, "Địa danh quá dài."),
  xaPhuong: z.string().trim().max(100, "Tên xã/phường quá dài.").optional().default(""), biThu: NGAN, hieuTruong: NGAN,
});

/** Tên tổ chức Đoàn hiển thị ở đầu trang: to_chuc.ten_don_vi, mặc định "Đoàn trường <tên trường>". */
export async function tenDonViDoan(p: PhienTruong): Promise<string> {
  const mac = `Đoàn trường ${p.truong.ten.replace(/^\s*trường\s+/i, "")}`;
  if (!p.namHoc) return mac;
  const r = await giaoDich(nguCanh(p), (c) => c.query(`SELECT ten_don_vi FROM to_chuc WHERE nam_hoc_id = $1`, [p.namHoc!.id]));
  return (r.rows[0]?.ten_don_vi as string | undefined)?.trim() || mac;
}

export async function layThongTinTruong(p: PhienTruong): Promise<ThongTinTruong> {
  batBuocVaiTro(p, "QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG", "BGH");
  return giaoDich(nguCanh(p), async (c) => {
    const t = (await c.query(`SELECT ma, ten FROM truong WHERE id = $1`, [p.truong.id])).rows[0];
    const e = (await c.query(`SELECT email FROM tai_khoan_chu WHERE truong_id = $1 ORDER BY id LIMIT 1`, [p.truong.id])).rows[0];
    const tc = p.namHoc
      ? (await c.query(`SELECT ten_don_vi, cap_tren, dia_danh, xa_phuong, lanh_dao FROM to_chuc WHERE nam_hoc_id = $1`, [p.namHoc.id])).rows[0]
      : undefined;
    return {
      ma: t.ma, tenTruong: t.ten, email: e?.email ?? null,
      tenDonVi: tc?.ten_don_vi ?? "", capTren: tc?.cap_tren ?? "", diaDanh: tc?.dia_danh ?? "", xaPhuong: tc?.xa_phuong ?? "",
      biThu: tc?.lanh_dao?.biThu ?? "", hieuTruong: tc?.lanh_dao?.hieuTruong ?? "",
    };
  });
}

export async function luuThongTinTruong(p: PhienTruong, v: z.input<typeof THONG_TIN>, ip?: string | null) {
  const vt = batBuocVaiTro(p, "QUAN_TRI_TRUONG");
  const d = kiemTra(THONG_TIN, v);
  if (!d.capTren && d.xaPhuong) d.capTren = capTrenMacDinh(d.xaPhuong);
  if (!p.namHoc) throw new LoiNghiepVu("Chưa có năm học hiện tại. Phụ trách thi đua cần tạo năm học trước.");
  const namHocId = p.namHoc.id;
  await giaoDich(nguCanh(p), async (c) => {
    const cuT = (await c.query(`SELECT ten FROM truong WHERE id = $1 FOR UPDATE`, [p.truong.id])).rows[0];
    await c.query(`UPDATE truong SET ten = $2, sua_luc = now() WHERE id = $1`, [p.truong.id, d.tenTruong]);
    const lanhDao = JSON.stringify({ biThu: d.biThu || null, hieuTruong: d.hieuTruong || null });
    const cu = (await c.query(`SELECT ten_don_vi, cap_tren, dia_danh, xa_phuong, lanh_dao FROM to_chuc WHERE nam_hoc_id = $1 FOR UPDATE`, [namHocId])).rows[0];
    if (cu) {
      await c.query(`UPDATE to_chuc SET ten_don_vi = $2, cap_tren = $3, dia_danh = $4, lanh_dao = $5, xa_phuong = $6 WHERE nam_hoc_id = $1`,
        [namHocId, d.tenDonVi, d.capTren || null, d.diaDanh || null, lanhDao, d.xaPhuong || null]);
    } else {
      await c.query(`INSERT INTO to_chuc (truong_id, nam_hoc_id, ten_don_vi, cap_tren, dia_danh, lanh_dao, xa_phuong) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [p.truong.id, namHocId, d.tenDonVi, d.capTren || null, d.diaDanh || null, lanhDao, d.xaPhuong || null]);
    }
    await ghiLichSu(c, nguoiThucHien(p, vt, ip), { bang: "to_chuc", banGhiId: namHocId, hanhDong: cu ? "SUA" : "THEM", cu: { tenTruong: cuT.ten, ...cu }, moi: d });
  });
}

/** Thông tin ký báo cáo (ai xem báo cáo cũng cần): tên Bí thư Đoàn trường, địa danh. */
export async function thongTinKyBaoCao(p: PhienTruong): Promise<{ biThu: string; diaDanh: string; coXaPhuong: boolean }> {
  if (!p.namHoc) return { biThu: "", diaDanh: "", coXaPhuong: false };
  return giaoDich(nguCanh(p), async (c) => {
    const tc = (await c.query(`SELECT dia_danh, xa_phuong, lanh_dao FROM to_chuc WHERE nam_hoc_id = $1`, [p.namHoc!.id])).rows[0];
    let biThu: string = tc?.lanh_dao?.biThu ?? "";
    if (!biThu) {
      const r = (await c.query(
        `SELECT coalesce(g.ho_ten, h.ho_ten) AS ho_ten FROM chuc_vu_doan v
           LEFT JOIN giao_vien g ON g.id = v.giao_vien_id LEFT JOIN hoc_sinh h ON h.id = v.hoc_sinh_id
          WHERE v.nam_hoc_id = $1 AND v.chuc_vu = 'BI_THU' LIMIT 1`, [p.namHoc!.id])).rows[0];
      biThu = r?.ho_ten ?? "";
    }
    return { biThu, diaDanh: diaDanhBaoCao(tc?.xa_phuong, tc?.dia_danh), coXaPhuong: !!tc?.xa_phuong?.trim() };
  });
}
