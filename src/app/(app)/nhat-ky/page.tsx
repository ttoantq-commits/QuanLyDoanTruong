import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { xemNhatKy } from "@/lib/services/tai-khoan";
import { TEN_VAI_TRO, laVaiTro } from "@/lib/vai-tro";

export const metadata: Metadata = { title: "Nhật ký" };

const TEN_HANH_DONG: Record<string, string> = {
  THEM: "Thêm", SUA: "Sửa", HUY: "Hủy", DOI_QUYEN: "Đổi quyền", KHOA_TAI_KHOAN: "Khóa tài khoản",
  MO_KHOA_TAI_KHOAN: "Mở khóa tài khoản", DAT_LAI_MAT_KHAU: "Đặt lại mật khẩu", DOI_MAT_KHAU: "Đổi mật khẩu",
  DANG_NHAP: "Đăng nhập", DANG_NHAP_SAI: "Đăng nhập sai", DANG_XUAT: "Đăng xuất", CHOT: "Chốt",
};

const dinhDang = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });

function tomTat(v: unknown) {
  if (v == null) return "";
  const s = JSON.stringify(v);
  return s.length > 160 ? s.slice(0, 160) + "…" : s;
}

export default async function TrangNhatKy({ searchParams }: { searchParams: Promise<{ trang?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG")) return <p className="the text-sm">Bạn không có quyền xem nhật ký.</p>;
  const trang = Math.max(1, Number((await searchParams).trang) || 1);
  const ds = await xemNhatKy(p, { trang });
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Nhật ký của trường</h1>
      <div className="the overflow-x-auto p-0">
        <table className="bang min-w-[640px]">
          <thead><tr><th>Thời gian</th><th>Người</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead>
          <tbody>
            {ds.map((d) => (
              <tr key={d.id}>
                <td className="whitespace-nowrap">{dinhDang.format(d.luc)}</td>
                <td>{d.hoTen ?? "—"}<div className="text-xs text-slate-400">{d.vaiTro && laVaiTro(d.vaiTro) ? TEN_VAI_TRO[d.vaiTro] : d.vaiTro}</div></td>
                <td>{TEN_HANH_DONG[d.hanhDong] ?? d.hanhDong}</td>
                <td className="text-xs">{d.bang}{d.banGhiId ? ` #${d.banGhiId}` : ""}</td>
                <td className="max-w-xs break-words text-xs text-slate-500">
                  {d.lyDo && <div>Lý do: {d.lyDo}</div>}
                  {d.cu != null && <div>Cũ: {tomTat(d.cu)}</div>}
                  {d.moi != null && <div>Mới: {tomTat(d.moi)}</div>}
                  {d.ip && <div>IP: {d.ip}</div>}
                </td>
              </tr>
            ))}
            {ds.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-400">Chưa có dữ liệu</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between">
        {trang > 1 ? <Link className="nut-phu nut-nho" href={`/nhat-ky?trang=${trang - 1}`}>← Mới hơn</Link> : <span />}
        {ds.length === 100 && <Link className="nut-phu nut-nho" href={`/nhat-ky?trang=${trang + 1}`}>Cũ hơn →</Link>}
      </div>
    </div>
  );
}
