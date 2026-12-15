import type { Metadata } from "next";
import { ngayVN, thuVN } from "@/lib/dinh-dang";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { ngayNhatKy, xemNhatKy } from "@/lib/services/tai-khoan";
import { TEN_VAI_TRO, laVaiTro } from "@/lib/vai-tro";

export const metadata: Metadata = { title: "Nhật ký" };

const TEN_HANH_DONG: Record<string, string> = {
  THEM: "Thêm", SUA: "Sửa", HUY: "Hủy", DOI_QUYEN: "Đổi quyền", KHOA_TAI_KHOAN: "Khóa tài khoản",
  MO_KHOA_TAI_KHOAN: "Mở khóa tài khoản", DAT_LAI_MAT_KHAU: "Đặt lại mật khẩu", DOI_MAT_KHAU: "Đổi mật khẩu",
  DANG_NHAP: "Đăng nhập", DANG_NHAP_SAI: "Đăng nhập sai", DANG_XUAT: "Đăng xuất", CHOT: "Chốt",
};


function tomTat(v: unknown) {
  if (v == null) return "";
  const s = JSON.stringify(v);
  return s.length > 160 ? s.slice(0, 160) + "…" : s;
}

const gio = (t: Date | string) => new Date(t).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" });

export default async function TrangNhatKy({ searchParams }: { searchParams: Promise<{ trang?: string; ngay?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG")) return <p className="the text-sm">Bạn không có quyền xem nhật ký.</p>;
  const sp = await searchParams;
  const trang = Math.max(1, Number(sp.trang) || 1);
  const ngayDs = await ngayNhatKy(p, { trang });
  const mo = sp.ngay && ngayDs.some((n) => n.ngay === sp.ngay) ? sp.ngay : null;
  const ds = mo ? await xemNhatKy(p, { ngay: mo }) : [];
  const url = (ngay?: string) => `/nhat-ky?${trang > 1 ? `trang=${trang}&` : ""}${ngay ? `ngay=${ngay}` : ""}`;
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Nhật ký của trường</h1>
      <ul className="the divide-y divide-slate-100 p-0">
        {ngayDs.map((n) => (
          <li key={n.ngay}>
            <Link href={n.ngay === mo ? url() : url(n.ngay)} scroll={false}
              className={`flex items-center justify-between px-4 py-2 text-sm hover:bg-slate-50 ${n.ngay === mo ? "bg-slate-50 font-semibold" : ""}`}>
              <span>{thuVN(n.ngay)}, {ngayVN(n.ngay)}</span>
              <span className="text-slate-500">{n.so} mục {n.ngay === mo ? "▾" : "▸"}</span>
            </Link>
            {n.ngay === mo && (
              <ul className="divide-y divide-slate-50 bg-slate-50/50 px-4 pb-2 text-sm">
                {ds.map((d) => (
                  <li key={d.id} className="py-1">
                    <div className="flex flex-wrap gap-x-2">
                      <span className="tabular-nums text-slate-500">{gio(d.luc)}</span>
                      <b className="font-medium">{d.hoTen ?? "—"}</b>
                      {d.vaiTro && <span className="text-slate-400">{laVaiTro(d.vaiTro) ? TEN_VAI_TRO[d.vaiTro] : d.vaiTro}</span>}
                      <span>· {TEN_HANH_DONG[d.hanhDong] ?? d.hanhDong}</span>
                      <span className="text-slate-500">{d.bang}{d.banGhiId ? ` #${d.banGhiId}` : ""}</span>
                    </div>
                    {(d.lyDo || d.cu != null || d.moi != null || d.ip) && (
                      <div className="break-words text-xs text-slate-500">
                        {[d.lyDo && `Lý do: ${d.lyDo}`, d.cu != null && `Cũ: ${tomTat(d.cu)}`, d.moi != null && `Mới: ${tomTat(d.moi)}`, d.ip && `IP: ${d.ip}`].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
        {ngayDs.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-400">Chưa có dữ liệu</li>}
      </ul>
      <div className="flex justify-between">
        {trang > 1 ? <Link className="nut-phu nut-nho" href={`/nhat-ky?trang=${trang - 1}`}>← Mới hơn</Link> : <span />}
        {ngayDs.length === 60 && <Link className="nut-phu nut-nho" href={`/nhat-ky?trang=${trang + 1}`}>Cũ hơn →</Link>}
      </div>
    </div>
  );
}
