import type { VaiTro } from "@/lib/vai-tro";

export type BieuTuong = "nha" | "but" | "xoay" | "nguoi" | "truong" | "banh-rang" | "so" | "ca-nhan";
export type MucMenu = { href: string; ten: string; tenNgan?: string; bieuTuong: BieuTuong; vaiTro?: VaiTro[]; noiBat?: VaiTro[] | "tat-ca" };

// Menu theo vai trò. Ẩn mục chỉ để dễ dùng; quyền thật được kiểm tra ở máy chủ cho từng thao tác.
// noiBat: vai trò nào thấy mục này ngay trên thanh đáy điện thoại (tối đa 3 mục + "Thêm").
export const MENU: MucMenu[] = [
  { href: "/tong-quan", ten: "Tổng quan", bieuTuong: "nha", noiBat: "tat-ca" },
  { href: "/nhap-diem", ten: "Nhập điểm", bieuTuong: "but", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "CO_DO", "QUAN_TRI_TRUONG", "BGH"], noiBat: ["PHU_TRACH", "DOAN_TRUONG", "CO_DO"] },
  { href: "/phan-cong", ten: "Phân công", bieuTuong: "xoay", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "CO_DO", "QUAN_TRI_TRUONG", "BGH"], noiBat: ["PHU_TRACH", "CO_DO"] },
  { href: "/quan-tri/tai-khoan", ten: "Tài khoản", bieuTuong: "nguoi", vaiTro: ["QUAN_TRI_TRUONG"], noiBat: ["QUAN_TRI_TRUONG"] },
  { href: "/quan-tri/truong", ten: "Thông tin trường", tenNgan: "Trường", bieuTuong: "truong", vaiTro: ["QUAN_TRI_TRUONG"], noiBat: ["QUAN_TRI_TRUONG"] },
  { href: "/cau-hinh", ten: "Cấu hình năm học", tenNgan: "Cấu hình", bieuTuong: "banh-rang", vaiTro: ["PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH"] },
  { href: "/nhat-ky", ten: "Nhật ký", bieuTuong: "so", vaiTro: ["QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG"] },
  { href: "/tai-khoan-cua-toi", ten: "Cá nhân", bieuTuong: "ca-nhan" },
];

/** Chia menu cho điện thoại: tối đa 4 ô; nếu nhiều hơn thì 3 ô chính + ô "Thêm". */
export function chiaMenuDienThoai(muc: MucMenu[], vaiTro: VaiTro[]) {
  if (muc.length <= 4) return { chinh: muc, them: [] as MucMenu[] };
  const noiBat = muc.filter((m) => m.noiBat === "tat-ca" || m.noiBat?.some((v) => vaiTro.includes(v)));
  const chinh = [...noiBat, ...muc.filter((m) => !noiBat.includes(m))].slice(0, 3);
  return { chinh: muc.filter((m) => chinh.includes(m)), them: muc.filter((m) => !chinh.includes(m)) };
}
