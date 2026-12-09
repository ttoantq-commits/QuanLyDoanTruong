import type { Metadata } from "next";
import Link from "next/link";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { xepHangTheo, type LoaiXepHang } from "@/lib/services/xep-hang";
import { danhSachDot, danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { diemVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Xếp hạng" };

const LOAI: { ma: LoaiXepHang; ten: string }[] = [
  { ma: "TUAN", ten: "Tuần" }, { ma: "DOT", ten: "Đợt thi đua" }, { ma: "HK1", ten: "Học kỳ 1" }, { ma: "HK2", ten: "Học kỳ 2" }, { ma: "NAM", ten: "Năm học" },
];

export default async function TrangXepHang({ searchParams }: { searchParams: Promise<{ loai?: string; id?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "GVCN")) return <p className="the text-sm">Bạn không có quyền xem xếp hạng.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const sp = await searchParams;
  const loai = (LOAI.find((l) => l.ma === sp.loai)?.ma ?? "TUAN") as LoaiXepHang;
  const [tuan, dot] = await Promise.all([danhSachTuan(p), danhSachDot(p)]);
  const id = loai === "TUAN" ? (tuan.find((t) => t.id === sp.id) ?? tuanMacDinh(tuan))?.id
    : loai === "DOT" ? (dot.find((d) => d.id === sp.id) ?? dot[0])?.id : null;
  const kq = (loai === "TUAN" || loai === "DOT") && !id ? null : await xepHangTheo(p, loai, id);
  const ds = kq ? [...kq.dong].sort((a, b) => (a.hang ?? 9999) - (b.hang ?? 9999)) : [];
  const chon = (href: string, ten: string, dang: boolean) => (
    <Link key={href} href={href} className={`rounded-lg border px-3 py-1.5 text-sm ${dang ? "border-doan bg-blue-50 font-medium text-doan" : "border-slate-300 text-slate-600"}`}>{ten}</Link>
  );
  return (
    <div className="space-y-4">
      <div className="the space-y-3">
        <h1 className="text-lg font-bold">Xếp hạng thi đua</h1>
        <div className="flex flex-wrap gap-2">{LOAI.map((l) => chon(`/xep-hang?loai=${l.ma}`, l.ten, l.ma === loai))}</div>
        {loai === "TUAN" && (
          <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
            {tuan.map((t) => chon(`/xep-hang?loai=TUAN&id=${t.id}`, `T${t.soTuan}`, t.id === id))}
          </div>
        )}
        {loai === "DOT" && (dot.length ? <div className="flex flex-wrap gap-2">{dot.map((d) => chon(`/xep-hang?loai=DOT&id=${d.id}`, d.ten, d.id === id))}</div>
          : <p className="text-sm text-slate-500">Chưa có đợt thi đua (tạo ở Cấu hình › Tuần &amp; đợt).</p>)}
      </div>
      {kq && (
        <section className="the p-0">
          <div className="px-4 pt-3 font-bold">{kq.tieuDe}</div>
          <p className="px-4 text-xs text-slate-500">
            {loai === "TUAN" ? "Điểm tuần của lớp." : `Điểm = trung bình các tuần lớp có điểm (${kq.soTuanTrongKhoang} tuần trong khoảng), làm tròn 2 chữ số.`} Bằng điểm thì cùng hạng.
          </p>
          <div className="overflow-x-auto">
            <table className="bang">
              <thead><tr><th>Hạng</th><th>Lớp</th><th className="text-right">Điểm</th>{loai !== "TUAN" && <th className="text-right">Số tuần chấm</th>}</tr></thead>
              <tbody>
                {ds.map((d) => (
                  <tr key={d.lopId} className={d.hang === null ? "text-slate-400" : ""}>
                    <td className="font-bold">{d.hang ?? "—"}</td><td>{d.tenLop}</td>
                    <td className="text-right font-semibold">{d.diem ? diemVN(d.diem) : "Chưa có điểm"}</td>
                    {loai !== "TUAN" && <td className="text-right">{d.soTuan}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
