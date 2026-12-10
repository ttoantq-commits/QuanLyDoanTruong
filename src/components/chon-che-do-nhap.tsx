import { ChonDieuHuong } from "@/components/chon-dieu-huong";

// Chọn chế độ nhập điểm trong cùng trang "Nhập điểm" (chỉ hiện với Phụ trách / Đoàn trường / Quản trị trường).
export function ChonCheDoNhap({ cheDo, tuanId }: { cheDo: "THUONG" | "TONG_KET"; tuanId: string }) {
  const q = `?tuan=${tuanId}`;
  return (
    <ChonDieuHuong
      nhan="Chế độ nhập"
      chon={cheDo === "THUONG" ? `/nhap-diem${q}` : `/nhap-diem/tong-ket${q}`}
      ds={[
        { href: `/nhap-diem${q}`, ten: "Hằng tuần" },
        { href: `/nhap-diem/tong-ket${q}`, ten: "Tổng kết trực tiếp" },
      ]}
    />
  );
}
