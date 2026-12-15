import type { VaiTro } from "@/lib/vai-tro";

export type BieuTuong = "nha" | "but" | "xoay" | "nguoi" | "truong" | "banh-rang" | "so" | "ca-nhan" | "lich" | "lop" | "hoc-sinh" | "co" | "barem" | "giao-vien" | "doan" | "bao-cao" | "chat" | "cup" | "ke-hoach" | "xuat" | "thong-tin";
export type MucMenu = { href: string; ten: string; tenNgan?: string; bieuTuong: BieuTuong; vaiTro?: VaiTro[]; noiBat?: VaiTro[] | "tat-ca"; nhom?: string; anVoi?: VaiTro[] /* ẩn nếu người dùng có một trong các vai trò này (đã có mục tương đương) */ };

// Menu theo vai trò. Ẩn mục chỉ để dễ dùng; quyền thật được kiểm tra ở máy chủ cho từng thao tác.
// noiBat: vai trò nào thấy mục này ngay trên thanh đáy điện thoại (tối đa 3 mục + "Thêm").
export const MENU: MucMenu[] = [
  { href: "/tong-quan", ten: "Tổng quan", bieuTuong: "nha", noiBat: "tat-ca" },
  { href: "/nhap-diem", ten: "Nhập điểm", bieuTuong: "but", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "CO_DO", "QUAN_TRI_TRUONG", "BGH"], noiBat: ["PHU_TRACH", "DOAN_TRUONG", "CO_DO"] },
  { href: "/phan-cong", ten: "Phân công", bieuTuong: "xoay", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "CO_DO", "QUAN_TRI_TRUONG", "BGH"], noiBat: ["PHU_TRACH", "CO_DO"] },
  { href: "/bao-cao-co-do", ten: "Báo cáo từ cờ đỏ", bieuTuong: "co", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "CO_DO", "GVCN"] },
  { href: "/bao-cao", ten: "Báo cáo tuần", bieuTuong: "bao-cao", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "GVCN"], noiBat: ["GVCN", "BGH"] },
  { href: "/xuat-bao-cao", ten: "Xuất báo cáo", bieuTuong: "xuat", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "GVCN"] },
  { href: "/xep-hang", ten: "Xếp hạng", bieuTuong: "cup", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "GVCN"] },
  { href: "/barem", ten: "Barem chấm", bieuTuong: "barem", vaiTro: ["CO_DO", "GVCN", "CAN_BO_LOP"], anVoi: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"] },
  { href: "/ke-hoach", ten: "Kế hoạch tuần", bieuTuong: "ke-hoach" },
  { href: "/tin-nhan", ten: "Tin nhắn", bieuTuong: "chat", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "CO_DO"] },
  { href: "/cau-hinh", ten: "Năm học", bieuTuong: "lich", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"], nhom: "Cấu hình" },
  { href: "/cau-hinh/lop", ten: "Lớp", bieuTuong: "lop", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"], nhom: "Cấu hình" },
  { href: "/cau-hinh/giao-vien", ten: "Giáo viên", bieuTuong: "giao-vien", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"], nhom: "Cấu hình" },
  { href: "/cau-hinh/hoc-sinh", ten: "Học sinh", bieuTuong: "hoc-sinh", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"], nhom: "Cấu hình" },
  { href: "/cau-hinh/tuan", ten: "Tuần & đợt", bieuTuong: "lich", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"], nhom: "Cấu hình" },
  { href: "/cau-hinh/co-do", ten: "Đội cờ đỏ", bieuTuong: "co", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"], nhom: "Cấu hình" },
  { href: "/cau-hinh/tieu-chi", ten: "Barem chấm", bieuTuong: "barem", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"], nhom: "Cấu hình" },
  { href: "/quan-tri/truong", ten: "Thiết đặt trường", bieuTuong: "truong", vaiTro: ["QUAN_TRI_TRUONG"], nhom: "Quản trị" },
  { href: "/to-chuc-doan", ten: "Tổ chức Đoàn", bieuTuong: "doan", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "GVCN", "CO_DO", "CAN_BO_LOP"], nhom: "Quản trị" },
  { href: "/quan-tri/tai-khoan", ten: "Tài khoản", bieuTuong: "nguoi", vaiTro: ["QUAN_TRI_TRUONG"], nhom: "Quản trị" },
  { href: "/quan-tri/google-sheets", ten: "Google Sheets", bieuTuong: "xuat", vaiTro: ["QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG"], nhom: "Quản trị" },
  { href: "/nhat-ky", ten: "Nhật ký", bieuTuong: "so", vaiTro: ["QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG"], nhom: "Quản trị" },
  { href: "/tai-khoan-cua-toi", ten: "Cá nhân", bieuTuong: "ca-nhan" },
  { href: "/gioi-thieu", ten: "Giới thiệu", bieuTuong: "thong-tin" },
];

/** Mục đang mở: mục có đường dẫn dài nhất khớp với trang hiện tại. */
export function mucDangMo(muc: { href: string }[], duong: string): string | undefined {
  return muc.filter((m) => duong === m.href || duong.startsWith(m.href + "/")).sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
