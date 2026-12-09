import type { VaiTro } from "@/lib/vai-tro";

export type MucMenu = { href: string; ten: string; vaiTro?: VaiTro[] };

// Menu theo vai trò. Ẩn mục chỉ để dễ dùng; quyền thật được kiểm tra ở máy chủ cho từng thao tác.
export const MENU: MucMenu[] = [
  { href: "/tong-quan", ten: "Tổng quan" },
  { href: "/nhap-diem", ten: "Nhập điểm", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "CO_DO", "QUAN_TRI_TRUONG", "BGH"] },
  { href: "/phan-cong", ten: "Phân công", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "CO_DO", "QUAN_TRI_TRUONG", "BGH"] },
  { href: "/cau-hinh", ten: "Cấu hình năm học", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"] },
  { href: "/quan-tri/truong", ten: "Thông tin trường", vaiTro: ["QUAN_TRI_TRUONG"] },
  { href: "/quan-tri/tai-khoan", ten: "Tài khoản", vaiTro: ["QUAN_TRI_TRUONG"] },
  { href: "/nhat-ky", ten: "Nhật ký", vaiTro: ["QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG"] },
  { href: "/tai-khoan-cua-toi", ten: "Cá nhân" },
];
