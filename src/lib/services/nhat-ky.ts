import type { PoolClient } from "pg";

export type HanhDong =
  | "THEM" | "SUA" | "HUY" | "KHONG_CHAM" | "XAC_NHAN_NGOAI_NGUONG" | "CHOT"
  | "DE_NGHI_MO_CHOT" | "XAC_NHAN_MO_CHOT" | "TU_CHOI_MO_CHOT" | "RUT_DE_NGHI_MO_CHOT"
  | "PHAN_HOI" | "XU_LY_PHAN_HOI" | "DOI_QUYEN" | "KHOA_TAI_KHOAN" | "MO_KHOA_TAI_KHOAN"
  | "DAT_LAI_MAT_KHAU" | "DOI_MAT_KHAU" | "DANG_NHAP" | "DANG_NHAP_SAI" | "DANG_XUAT"
  | "XUAT_DU_LIEU" | "TRUY_CAP_HO_TRO";

export type NguoiThucHien = {
  truongId: string;
  nguoiDungId?: string | null;
  qthtId?: string | null;
  hoTen?: string | null;
  vaiTro?: string | null;
  ip?: string | null;
};

/** Ghi nhật ký của trường (bảng chỉ thêm). Phải gọi trong giao dịch đã đặt ngữ cảnh của trường đó. */
export async function ghiLichSu(
  c: PoolClient,
  ai: NguoiThucHien,
  v: { bang: string; banGhiId?: string | number | null; hanhDong: HanhDong; cu?: unknown; moi?: unknown; lyDo?: string | null },
) {
  await c.query(
    `INSERT INTO lich_su_thay_doi (truong_id, bang, ban_ghi_id, hanh_dong, gia_tri_cu, gia_tri_moi, ly_do,
                                   nguoi_id, qtht_id, vai_tro, ho_ten_chup, ip)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [
      ai.truongId, v.bang, v.banGhiId ?? null, v.hanhDong,
      v.cu === undefined ? null : JSON.stringify(v.cu),
      v.moi === undefined ? null : JSON.stringify(v.moi),
      v.lyDo ?? null, ai.nguoiDungId ?? null, ai.qthtId ?? null, ai.vaiTro ?? null, ai.hoTen ?? null,
      ai.ip || null,
    ],
  );
}

/** Nhật ký thao tác của quản trị hệ thống (bảng chỉ thêm). */
export async function ghiNhatKyHeThong(
  c: PoolClient,
  v: { qthtId: string | null; truongId?: string | null; hanhDong: string; chiTiet?: unknown; ip?: string | null },
) {
  await c.query(
    `INSERT INTO nhat_ky_he_thong (qtht_id, truong_id, hanh_dong, chi_tiet, ip) VALUES ($1,$2,$3,$4,$5)`,
    [v.qthtId, v.truongId ?? null, v.hanhDong, v.chiTiet === undefined ? null : JSON.stringify(v.chiTiet), v.ip || null],
  );
}
