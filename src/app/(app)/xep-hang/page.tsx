import type { Metadata } from "next";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { xepHangTheo, type LoaiXepHang } from "@/lib/services/xep-hang";
import { MAU_CUOI, MAU_DAU, TEN_CUOI, mauHang, mucHang, nenHang } from "@/lib/bieu-do";
import { danhSachDot, danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { diemVN, ngayVN } from "@/lib/dinh-dang";
import { ChonDieuHuong } from "@/components/chon-dieu-huong";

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
  const hangCuoi = Math.max(0, ...ds.map((d) => d.hang ?? 0));
  return (
    <div className="space-y-4">
      <div className="the space-y-3">
        <h1 className="text-lg font-bold">Xếp hạng thi đua</h1>
        <div className="flex flex-col gap-3 sm:flex-row">
          <ChonDieuHuong nhan="Xếp hạng theo" chon={`/xep-hang?loai=${loai}`} ds={LOAI.map((l) => ({ href: `/xep-hang?loai=${l.ma}`, ten: l.ten }))} />
          {loai === "TUAN" && id && (
            <ChonDieuHuong nhan="Tuần" chon={`/xep-hang?loai=TUAN&id=${id}`} ds={tuan.map((t) => ({ href: `/xep-hang?loai=TUAN&id=${t.id}`, ten: `${t.ten} (${ngayVN(t.tuNgay)} – ${ngayVN(t.denNgay)})` }))} />
          )}
          {loai === "DOT" && id && <ChonDieuHuong nhan="Đợt thi đua" chon={`/xep-hang?loai=DOT&id=${id}`} ds={dot.map((d) => ({ href: `/xep-hang?loai=DOT&id=${d.id}`, ten: d.ten }))} />}
        </div>
        {loai === "DOT" && !dot.length && <p className="text-sm text-slate-500">Chưa có đợt thi đua (tạo ở Cấu hình › Tuần &amp; đợt).</p>}
      </div>
      {kq && (
        <section className="the p-0">
          <div className="px-4 pt-3 font-bold">{kq.tieuDe}</div>
          <p className="px-4 text-xs text-slate-500">
            {loai === "TUAN" ? "Điểm tuần của lớp." : `Điểm = tổng điểm các tuần lớp có điểm (${kq.soTuanTrongKhoang} tuần trong khoảng).`} Bằng điểm thì cùng hạng.
          </p>
          {hangCuoi > 3 && (
            <p className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-1 text-xs">
              {MAU_DAU.map((m, k) => <span key={m} className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: m }} /> Hạng {k + 1}</span>)}
              {MAU_CUOI.map((m, k) => <span key={m} className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: m }} /> {TEN_CUOI[k]}</span>)}
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="bang">
              <thead><tr><th>Hạng</th><th>Lớp</th><th className="text-right">{loai === "TUAN" ? "Điểm" : "Tổng điểm"}</th>{loai !== "TUAN" && <th className="text-right">Số tuần chấm</th>}</tr></thead>
              <tbody>
                {ds.map((d) => {
                  const nh = mucHang(d.hang, hangCuoi);
                  return (
                  <tr key={d.lopId} className={d.hang === null ? "text-slate-400" : nenHang(nh)}>
                    <td className="font-bold" style={nh ? { boxShadow: `inset 5px 0 0 ${mauHang(nh)}` } : undefined}>{d.hang ?? "—"}</td>
                    <td className={nh ? "font-semibold" : ""}>{d.tenLop}</td>
                    <td className="text-right font-semibold">{d.diem ? diemVN(d.diem) : "Chưa có điểm"}</td>
                    {loai !== "TUAN" && <td className="text-right">{d.soTuan}</td>}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
