import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { TEN_VAI_TRO } from "@/lib/vai-tro";

export const metadata: Metadata = { title: "Tổng quan" };

export default async function TongQuan({ searchParams }: { searchParams: Promise<{ "da-doi-mk"?: string }> }) {
  const p = await batBuocDangNhap();
  const sp = await searchParams;
  const vt = new Set(p.vaiTro.map((v) => v.vaiTro));
  return (
    <div className="space-y-4">
      {sp["da-doi-mk"] && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.</p>}
      <section className="the">
        <h1 className="text-lg font-bold">Xin chào, {p.nguoiDung.hoTen}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Vai trò:{" "}
          {p.vaiTro.length === 0 ? <em>chưa được gán vai trò nào – liên hệ Quản trị trường</em>
            : p.vaiTro.map((v) => TEN_VAI_TRO[v.vaiTro] + (v.tenLop ? ` lớp ${v.tenLop}` : "")).join(", ")}
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        {vt.has("QUAN_TRI_TRUONG") && (
          <Link href="/quan-tri/tai-khoan" className="the block hover:border-doan">
            <div className="font-semibold">Tài khoản và vai trò</div>
            <div className="text-sm text-slate-500">Tạo tài khoản, gán vai trò, khóa, đặt lại mật khẩu</div>
          </Link>
        )}
        {(vt.has("QUAN_TRI_TRUONG") || vt.has("PHU_TRACH") || vt.has("DOAN_TRUONG")) && (
          <Link href="/nhat-ky" className="the block hover:border-doan">
            <div className="font-semibold">Nhật ký</div>
            <div className="text-sm text-slate-500">Ai đã làm gì, lúc nào</div>
          </Link>
        )}
        <div className="the border-dashed text-sm text-slate-500">
          Các chức năng năm học, lớp, tuần, tiêu chí, nhập điểm, chốt và xếp hạng sẽ xuất hiện ở các bản cập nhật tiếp theo.
        </div>
      </section>
    </div>
  );
}
