// Lỗi nghiệp vụ: thông điệp hiển thị thẳng cho người dùng (tiếng Việt).
export class LoiNghiepVu extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LoiNghiepVu";
  }
}

export class KhongCoQuyen extends LoiNghiepVu {
  constructor(message = "Bạn không có quyền thực hiện thao tác này.") {
    super(message);
    this.name = "KhongCoQuyen";
  }
}

type LoiPg = { code?: string; constraint?: string; message?: string };

const THONG_DIEP_RANG_BUOC: Record<string, string> = {
  truong_ma_uq: "Mã trường đã tồn tại.",
  nguoi_dung_ten_uq: "Tên đăng nhập đã có trong trường.",
  qtht_ten_uq: "Tên đăng nhập quản trị hệ thống đã tồn tại.",
  vtnd_uq: "Tài khoản đã có vai trò này.",
  vtnd_gvcn_lop_uq: "Lớp này đã có giáo viên chủ nhiệm.",
  nam_hoc_ten_uq: "Năm học này đã có.",
  nam_hoc_hien_tai_uq: "Trường đã có một năm học hiện tại.",
  lop_ten_uq: "Tên lớp đã có trong năm học.",
  tuan_so_uq: "Số tuần đã có trong năm học.",
  tieu_chi_stt_uq: "Số thứ tự tiêu chí đã có trong năm học.",
  dot_ten_uq: "Tên đợt đã có trong năm học.",
};

/** Đổi lỗi PostgreSQL thành thông điệp dễ hiểu; lỗi lạ thì trả null để ghi log và báo lỗi chung. */
export function dichLoiPg(e: unknown): string | null {
  const l = e as LoiPg;
  if (!l || typeof l !== "object") return null;
  if (l.code === "23505") return (l.constraint && THONG_DIEP_RANG_BUOC[l.constraint]) || "Dữ liệu bị trùng.";
  if (l.code === "23P01") return "Khoảng ngày bị chồng lên một tuần khác.";
  if (l.code === "23503") return "Dữ liệu liên quan không tồn tại hoặc không thuộc trường của bạn.";
  if (l.code === "23514" || l.code === "42501") {
    // Thông điệp tự viết trong trigger (tiếng Việt) thì dùng luôn; ràng buộc CHECK thì báo chung
    if (l.message && /[À-ỹ]/.test(l.message)) return l.message;
    return "Dữ liệu không hợp lệ.";
  }
  return null;
}

export function thongDiepLoi(e: unknown): string {
  if (e instanceof LoiNghiepVu) return e.message;
  const d = dichLoiPg(e);
  if (d) return d;
  console.error(e);
  return "Đã có lỗi xảy ra. Vui lòng thử lại.";
}
