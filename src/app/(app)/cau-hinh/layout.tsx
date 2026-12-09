import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { TieuDeCauHinh } from "./tab";

export default async function BoCucCauHinh({ children }: { children: React.ReactNode }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH")) return <p className="the text-sm">Bạn không có quyền xem cấu hình năm học.</p>;
  return (
    <div className="space-y-4">
      <TieuDeCauHinh />
      {!coVaiTro(p, "PHU_TRACH") && (
        <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
          Chỉ Phụ trách thi đua được sửa cấu hình{coVaiTro(p, "DOAN_TRUONG") ? " (Đoàn trường được nhập tiêu chí)" : ""}. Bạn đang ở chế độ xem.
        </p>
      )}
      {children}
      {!p.namHoc && <p className="text-sm text-slate-500">Hãy tạo năm học và đánh dấu “năm học hiện tại” trước, các mục khác mới dùng được. <Link className="text-doan" href="/cau-hinh">Năm học</Link></p>}
    </div>
  );
}
