export const VAI_TRO = ["QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG", "CO_DO", "GVCN", "BGH", "CAN_BO_LOP"] as const;
export type VaiTro = (typeof VAI_TRO)[number];

export const TEN_VAI_TRO: Record<VaiTro, string> = {
  QUAN_TRI_TRUONG: "Quản trị trường",
  PHU_TRACH: "Phụ trách thi đua",
  DOAN_TRUONG: "Đoàn trường",
  CO_DO: "Cờ đỏ",
  GVCN: "Giáo viên chủ nhiệm",
  BGH: "Ban giám hiệu",
  CAN_BO_LOP: "Cán bộ lớp",
};

/** Vai trò gắn với một lớp (cần chọn lớp khi gán). */
export const VAI_TRO_CO_LOP: VaiTro[] = ["GVCN", "CAN_BO_LOP"];

export function laVaiTro(s: string): s is VaiTro {
  return (VAI_TRO as readonly string[]).includes(s);
}
