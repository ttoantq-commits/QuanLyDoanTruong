import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { baoCaoKy, TEN_LOAI_KY, type LoaiKy, type MucHocSinh } from "@/lib/services/bao-cao-ky";
import { danhSachDot, danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { NutIn } from "@/components/nut-in";
import { hdGuiBaoCaoKy } from "@/app/actions/bao-cao";
import { diemVN, gioVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Xuất báo cáo" };

const LOAI: LoaiKy[] = ["TUAN", "DOT", "HK1", "HK2", "NAM"];
const XEM = [
  { ma: "tong-hop", ten: "Báo cáo tổng hợp" },
  { ma: "vi-pham", ten: "DS HS vi phạm" },
  { ma: "tot", ten: "DS HS thực hiện tốt" },
] as const;

const so = (x: number) => diemVN(String(x));

function BangHocSinh({ ds, am }: { ds: MucHocSinh[]; am: boolean }) {
  if (!ds.length) return <p className="italic">Không có học sinh nào {am ? "vi phạm" : "được ghi nhận thực hiện tốt"} trong kỳ này.</p>;
  return (
    <table className="bang-in">
      <thead><tr><th className="w-10">STT</th><th>Họ và tên</th><th className="w-16">Lớp</th><th className="w-14">Số lần</th><th className="w-16">Điểm</th><th>Nội dung</th></tr></thead>
      <tbody>
        {ds.map((x, i) => (
          <tr key={i}><td className="text-center">{i + 1}</td><td>{x.hoTen}</td><td className="text-center">{x.tenLop}</td>
            <td className="text-center">{x.soLan}</td><td className="text-center">{x.tongDiem > 0 ? "+" : ""}{so(x.tongDiem)}</td><td>{x.chiTiet}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function XuatBaoCao({ searchParams }: { searchParams: Promise<{ loai?: string; id?: string; xem?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "GVCN")) return <p className="the text-sm">Bạn không có quyền xem báo cáo.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const sp = await searchParams;
  const loai = (LOAI.find((l) => l === sp.loai) ?? "TUAN") as LoaiKy;
  const xem = XEM.find((x) => x.ma === sp.xem)?.ma ?? "tong-hop";
  const [tuan, dot] = await Promise.all([danhSachTuan(p), danhSachDot(p)]);
  const id = loai === "TUAN" ? (tuan.find((t) => t.id === sp.id) ?? tuanMacDinh(tuan))?.id ?? null
    : loai === "DOT" ? (dot.find((d) => d.id === sp.id) ?? dot[0])?.id ?? null : null;
  const bc = (loai === "TUAN" || loai === "DOT") && !id ? null : await baoCaoKy(p, loai, id);
  const url = (o: { loai?: string; id?: string | null; xem?: string }) => {
    const q = new URLSearchParams({ loai: o.loai ?? loai, xem: o.xem ?? xem });
    const i = o.id === undefined ? id : o.id;
    if (i) q.set("id", i);
    return `/xuat-bao-cao?${q}`;
  };
  const chon = (href: string, ten: string, dang: boolean) => (
    <Link key={href} href={href} className={`rounded-lg border px-3 py-1.5 text-sm ${dang ? "border-doan bg-blue-50 font-medium text-doan" : "border-slate-300 text-slate-600"}`}>{ten}</Link>
  );
  const xepHang = bc ? [...bc.dong].sort((a, b) => (a.hang ?? 9999) - (b.hang ?? 9999)) : [];
  const nay = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));
  const tieuDeVb = xem === "tong-hop" ? "BÁO CÁO KẾT QUẢ THI ĐUA" : xem === "vi-pham" ? "DANH SÁCH HỌC SINH VI PHẠM" : "DANH SÁCH HỌC SINH THỰC HIỆN TỐT";

  return (
    <div className="space-y-4">
      <div className="the space-y-3 print:hidden">
        <h1 className="text-lg font-bold">Xuất báo cáo</h1>
        <div className="flex flex-wrap gap-2">{LOAI.map((l) => chon(url({ loai: l, id: null }), TEN_LOAI_KY[l], l === loai))}</div>
        {loai === "TUAN" && (
          <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">{tuan.map((t) => chon(url({ id: t.id }), `T${t.soTuan}`, t.id === id))}</div>
        )}
        {loai === "DOT" && (dot.length ? <div className="flex flex-wrap gap-2">{dot.map((d) => chon(url({ id: d.id }), d.ten, d.id === id))}</div>
          : <p className="text-sm text-slate-500">Chưa có đợt thi đua.</p>)}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">{XEM.map((x) => chon(url({ xem: x.ma }), x.ten, x.ma === xem))}</div>
        {bc && !bc.chuaGui && (
          <div className="flex flex-wrap gap-2">
            <NutIn />
            <a className="nut-phu" href={`/api/bao-cao-ky?loai=${loai}${id ? `&id=${id}` : ""}`}>Tải Excel</a>
            {loai === "TUAN" && id && <Link className="nut-phu" href={`/bao-cao/xem-truoc?tuan=${id}`}>Báo cáo tuần đầy đủ</Link>}
          </div>
        )}
        {bc?.laQuanTri && (
          <div className={`flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-sm ${bc.daGui ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"}`}>
            <span className="mr-auto">{bc.daGui ? <>Đã gửi cho GVCN lúc <b>{gioVN(bc.daGui)}</b>. GVCN xem, tải Excel và in được.</> : "Chưa gửi: GVCN chưa xem được báo cáo này."}</span>
            <FormHanhDong action={hdGuiBaoCaoKy} className="inline">
              <input type="hidden" name="loai" value={loai} /><input type="hidden" name="id" value={id ?? ""} /><input type="hidden" name="gui" value={bc.daGui ? "0" : "1"} />
              <NutGui className={bc.daGui ? "nut-phu" : "nut-chinh"}>{bc.daGui ? "Thu hồi" : "Gửi cho GVCN"}</NutGui>
            </FormHanhDong>
          </div>
        )}
      </div>

      {bc?.chuaGui && <p className="the text-sm">Đoàn trường chưa gửi báo cáo {bc.tieuDe.toLowerCase()}. Khi được gửi, bạn sẽ xem, tải Excel và in được tại đây.</p>}

      {bc && !bc.chuaGui && (
        <article className="font-van-ban mx-auto max-w-[210mm] space-y-4 bg-white p-[10mm] text-[13pt] leading-relaxed text-black shadow-lg ring-1 ring-slate-200 sm:p-[16mm] print:max-w-none print:p-0 print:shadow-none print:ring-0">
          <div className="flex justify-between gap-4 text-center text-[11pt]">
            <div><div className="font-bold uppercase">BCH Đoàn {p.truong.ten}</div><div>***</div></div>
            <div>
              <div className="font-bold underline underline-offset-4">ĐOÀN TNCS HỒ CHÍ MINH</div>
              <div className="mt-2 italic">Ngày {nay.getDate()} tháng {nay.getMonth() + 1} năm {nay.getFullYear()}</div>
            </div>
          </div>
          <div className="text-center">
            <h2 className="text-[15pt] font-bold uppercase">{tieuDeVb}</h2>
            <div className="font-bold uppercase">{bc.tieuDe}</div>
            <div className="italic">({loai !== "NAM" && `Năm học ${p.namHoc.ten} · `}{bc.soTuan} tuần{!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH") && xem !== "tong-hop" ? " · lớp chủ nhiệm" : ""})</div>
          </div>

          {xem === "tong-hop" && (
            <div className="overflow-x-auto">
              <table className="bang-in">
                <thead>
                  <tr><th rowSpan={2}>Hạng</th><th rowSpan={2}>Lớp</th><th rowSpan={2}>Điểm TB</th><th colSpan={2}>Nền nếp</th><th colSpan={2}>Học tập</th><th rowSpan={2}>Điểm cộng / trừ</th></tr>
                  <tr><th>Việc tốt</th><th>Vi phạm</th><th>Tốt</th><th>Kém</th></tr>
                </thead>
                <tbody>
                  {xepHang.map((d) => (
                    <tr key={d.lopId}>
                      <td className="text-center font-bold">{d.hang ?? "—"}</td><td className="text-center">{d.tenLop}</td>
                      <td className="text-center">{d.diem ? diemVN(d.diem) : "—"}</td>
                      <td className="text-center">{d.viecTot || ""}</td><td className="text-center">{d.viPham || ""}</td>
                      <td className="text-center">{d.hocTapTot || ""}</td><td className="text-center">{d.hocTapKem || ""}</td>
                      <td className="text-center">{d.diemCong ? `+${so(d.diemCong)}` : ""}{d.diemCong && d.diemTru ? " / " : ""}{d.diemTru ? so(d.diemTru) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {loai !== "TUAN" && <p className="mt-1 text-[11pt] italic">Điểm TB = trung bình các tuần lớp có điểm, làm tròn 2 chữ số; bằng điểm thì cùng hạng.</p>}
            </div>
          )}
          {xem === "vi-pham" && <BangHocSinh ds={bc.viPham} am />}
          {xem === "tot" && <BangHocSinh ds={bc.tot} am={false} />}

          <div className="flex justify-end pt-4">
            <div className="w-64 text-center">
              <div className="font-bold">NGƯỜI LẬP BÁO CÁO</div>
              <div className="h-20" />
              <div className="font-bold">{p.nguoiDung.hoTen}</div>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}
