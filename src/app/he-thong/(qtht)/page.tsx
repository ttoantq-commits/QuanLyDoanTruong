import type { Metadata } from "next";
import Link from "next/link";
import { batBuocQtht } from "@/lib/auth/phien-hien-tai";
import { theoDoiTruong, type TruongTheoDoi } from "@/lib/services/he-thong";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonDieuHuong } from "@/components/chon-dieu-huong";
import { hanhDongTaoTruong } from "@/app/actions/he-thong";
import { boDau, gioVN } from "@/lib/dinh-dang";
import { TrangThaiTruong } from "./trang-thai";

export const metadata: Metadata = { title: "Các trường đang dùng" };

const TEN_VAI_TRO: Record<string, string> = {
  QUAN_TRI_TRUONG: "Quản trị", PHU_TRACH: "Phụ trách", DOAN_TRUONG: "Đoàn trường", CO_DO: "Cờ đỏ", GVCN: "GVCN", BGH: "BGH",
};
const LOC: Record<string, { ten: string; dk: (t: TruongTheoDoi) => boolean }> = {
  tat_ca: { ten: "Tất cả", dk: () => true },
  dang_dung: { ten: "Đang dùng (7 ngày qua)", dk: (t) => t.dung7Ngay > 0 },
  khong_dung: { ten: "Không hoạt động 30 ngày", dk: (t) => t.dung30Ngay === 0 },
  tu_dang_ky: { ten: "Tự đăng ký", dk: (t) => t.tuDangKy },
  tam_khoa: { ten: "Tạm khóa / ngừng", dk: (t) => t.trangThai !== "HOAT_DONG" },
};
const XEP: Record<string, { ten: string; so: (a: TruongTheoDoi, b: TruongTheoDoi) => number }> = {
  ma: { ten: "Mã trường (A→Z)", so: (a, b) => a.ma.localeCompare(b.ma) },
  moi: { ten: "Mới đăng ký trước", so: (a, b) => +b.taoLuc - +a.taoLuc },
  hoat_dong: { ten: "Hoạt động gần nhất", so: (a, b) => +(b.lanCuoi ?? 0) - +(a.lanCuoi ?? 0) },
};

function luc(d: Date | null) {
  if (!d) return "Chưa đăng nhập";
  const phut = Math.round((Date.now() - +d) / 60000);
  if (phut < 60) return `${Math.max(phut, 1)} phút trước`;
  if (phut < 1440) return `${Math.round(phut / 60)} giờ trước`;
  if (phut < 1440 * 30) return `${Math.round(phut / 1440)} ngày trước`;
  return gioVN(d).slice(0, 10);
}

export default async function TrangQtht({ searchParams }: { searchParams: Promise<{ loc?: string; xep?: string; q?: string }> }) {
  const p = await batBuocQtht();
  const sp = await searchParams;
  const loc = sp.loc && LOC[sp.loc] ? sp.loc : "tat_ca";
  const xep = sp.xep && XEP[sp.xep] ? sp.xep : "ma";
  const q = (sp.q ?? "").trim();
  const tatCa = await theoDoiTruong(p);
  const tim = boDau(q).toLowerCase();
  const ds = tatCa.filter(LOC[loc].dk)
    .filter((t) => !tim || boDau(`${t.ma} ${t.ten} ${t.emailDangKy ?? ""}`).toLowerCase().includes(tim))
    .sort(XEP[xep].so);
  const url = (o: { loc?: string; xep?: string }) => {
    const u = new URLSearchParams({ loc: o.loc ?? loc, xep: o.xep ?? xep });
    if (q) u.set("q", q);
    return `/he-thong?${u}`;
  };
  const that = tatCa.filter((t) => !t.laGiaLap);
  const o: [string, number, string][] = [
    ["Số trường", that.length, `${tatCa.length - that.length} trường giả lập không tính`],
    ["Đang dùng 7 ngày qua", that.filter((t) => t.dung7Ngay > 0).length, `${that.reduce((s, t) => s + t.dung7Ngay, 0)} người đăng nhập`],
    ["Đăng ký mới 30 ngày", that.filter((t) => t.moi30Ngay).length, `${that.filter((t) => t.tuDangKy).length} trường tự đăng ký`],
    ["Tổng tài khoản", that.reduce((s, t) => s + t.soTaiKhoan, 0), `${that.reduce((s, t) => s + t.soTaiKhoanHoatDong, 0)} đang mở`],
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-lg font-bold">Các trường đang dùng phần mềm</h1>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {o.map(([ten, so, phu]) => (
          <div key={ten} className="the">
            <p className="text-sm text-slate-500">{ten}</p>
            <p className="text-2xl font-bold">{so}</p>
            <p className="text-xs text-slate-500">{phu}</p>
          </div>
        ))}
      </section>

      <section className="the space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <form className="min-w-0 flex-[2]" action="/he-thong">
            <input type="hidden" name="loc" value={loc} /><input type="hidden" name="xep" value={xep} />
            <label className="nhan" htmlFor="q">Tìm trường</label>
            <input id="q" name="q" defaultValue={q} className="o-nhap" placeholder="Mã, tên trường hoặc email người đăng ký" />
          </form>
          <ChonDieuHuong nhan="Lọc" chon={url({})} ds={Object.entries(LOC).map(([k, v]) => ({ href: url({ loc: k }), ten: v.ten }))} />
          <ChonDieuHuong nhan="Sắp xếp" chon={url({})} ds={Object.entries(XEP).map(([k, v]) => ({ href: url({ xep: k }), ten: v.ten }))} />
        </div>
        <p className="text-xs text-slate-500">Hiện {ds.length}/{tatCa.length} trường. Chỉ thống kê tài khoản và lượt đăng nhập; Quản trị hệ thống không xem được điểm, học sinh, báo cáo của trường.</p>
      </section>

      <section className="the overflow-x-auto p-0">
        <table className="bang">
          <thead><tr><th>Mã</th><th>Trường</th><th>Ngày tạo</th><th className="text-right">Tài khoản</th><th className="text-right" title="Số người khác nhau đã đăng nhập, dùng phần mềm trong 7 ngày gần đây">Người dùng 7 ngày qua</th><th>Hoạt động gần nhất</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>
            {ds.map((t) => (
              <tr key={t.id}>
                <td className="font-mono">{t.ma}</td>
                <td>
                  <div>{t.ten}{t.laGiaLap && <span className="huy-hieu ml-2 bg-amber-100 text-amber-800">Giả lập</span>}</div>
                  <div className="text-xs text-slate-500">
                    {t.tuDangKy ? "Tự đăng ký" : "Tạo thủ công"}{t.emailDangKy && <> · {t.emailDangKy}</>}
                  </div>
                </td>
                <td className="whitespace-nowrap">{gioVN(t.taoLuc).slice(0, 10)}</td>
                <td className="text-right" title={Object.entries(t.theoVaiTro).map(([k, v]) => `${TEN_VAI_TRO[k] ?? k}: ${v}`).join(", ")}>
                  {t.soTaiKhoan}
                  <div className="text-xs text-slate-500">{Object.entries(t.theoVaiTro).filter(([k]) => k === "CO_DO" || k === "GVCN").map(([k, v]) => `${v} ${TEN_VAI_TRO[k]}`).join(", ")}</div>
                </td>
                <td className="text-right">{t.dung7Ngay}<div className="text-xs text-slate-500">{t.soLanDangNhap30Ngay} lần đăng nhập/30 ngày</div></td>
                <td className="whitespace-nowrap">{luc(t.lanCuoi)}</td>
                <td><TrangThaiTruong tt={t.trangThai} /></td>
                <td className="text-right"><Link className="nut-phu nut-nho" href={`/he-thong/truong/${t.id}`}>Quản lý</Link></td>
              </tr>
            ))}
            {ds.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-slate-400">Không có trường nào</td></tr>}
          </tbody>
        </table>
      </section>

      <details className="the">
        <summary className="cursor-pointer font-bold">+ Thêm trường thủ công</summary>
        <FormHanhDong action={hanhDongTaoTruong} xoaSauKhiXong className="mt-3 grid gap-3 sm:grid-cols-[10rem_1fr_auto_auto] sm:items-end">
          <div>
            <label className="nhan">Mã trường</label>
            <input name="ma" className="o-nhap uppercase" required pattern="[A-Za-z0-9_\-]{2,30}" placeholder="VD: THPTMQ"
              title="Chữ không dấu, số, gạch; 2–30 ký tự" />
          </div>
          <div>
            <label className="nhan">Tên trường</label>
            <input name="ten" className="o-nhap" required maxLength={200} placeholder="VD: Trường THPT Minh Quang" />
          </div>
          <label className="flex items-center gap-3 pb-3 text-sm"><input type="checkbox" name="laGiaLap" value="1" /> Trường giả lập</label>
          <NutGui>Thêm</NutGui>
        </FormHanhDong>
        <p className="mt-2 text-xs text-slate-500">Thường không cần: các trường tự đăng ký ở trang đăng nhập. Trường giả lập dùng để kiểm tra cách ly dữ liệu.</p>
      </details>
    </div>
  );
}
