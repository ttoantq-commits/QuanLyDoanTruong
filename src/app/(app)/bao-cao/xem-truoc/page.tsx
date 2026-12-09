import { TopCuoi } from "@/components/top-cuoi";
import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { baoCaoTuan } from "@/lib/services/bao-cao";
import { danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { NutIn } from "@/components/nut-in";
import { ChuKyBaoCao } from "@/components/chu-ky-bao-cao";
import { thongTinKyBaoCao } from "@/lib/services/thong-tin-truong";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdGuiBaoCao } from "@/app/actions/bao-cao";
import { diemVN, ngayVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Xem trước báo cáo tuần" };

export default async function XemTruocBaoCao({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "GVCN")) return <p className="the text-sm">Bạn không có quyền xem báo cáo.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const ds = await danhSachTuan(p);
  if (!ds.length) return <p className="the text-sm">Chưa có tuần nào.</p>;
  const { tuan } = await searchParams;
  const chon = ds.find((t) => t.id === tuan) ?? tuanMacDinh(ds)!;
  const bc = await baoCaoTuan(p, chon.id);
  if (bc.chuaGui) return <p className="the text-sm">Đoàn trường chưa gửi báo cáo {bc.tuan.ten}. Khi báo cáo được gửi, bạn sẽ xem được báo cáo chung và chi tiết lớp chủ nhiệm tại đây.</p>;
  const xepHang = [...bc.dong].filter((d) => d.hang !== null).sort((a, b) => a.hang! - b.hang!);
  const chuaCo = bc.dong.filter((d) => d.hang === null);
  const ky = await thongTinKyBaoCao(p);
  const nay = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));

  return (
    <div className="space-y-4">
      <div className="the flex flex-wrap items-center gap-2 print:hidden">
        <span className="mr-auto text-sm font-semibold">Xem trước báo cáo · {bc.tuan.ten}</span>
        <Link className="nut-phu" href={`/bao-cao?tuan=${chon.id}`}>← Quay lại chỉnh sửa</Link>
        <a className="nut-phu" href={`/api/bao-cao-tuan?tuan=${chon.id}`}>Tải Excel</a>
        <NutIn />
        {bc.laQuanTri && !bc.daGui && (
          <FormHanhDong action={hdGuiBaoCao} className="inline">
            <input type="hidden" name="tuanId" value={bc.tuan.id} /><input type="hidden" name="gui" value="1" />
            <NutGui className="nut-chinh">Gửi báo cáo cho GVCN</NutGui>
          </FormHanhDong>
        )}
        {bc.laQuanTri && bc.daGui && <span className="huy-hieu bg-green-100 text-green-800">✓ Đã gửi GVCN</span>}
      </div>

      <article className="ban-in mx-auto max-w-[210mm] space-y-4 bg-white p-[12mm] text-[13pt] leading-relaxed text-black shadow-lg ring-1 ring-slate-200 sm:p-[18mm] font-van-ban print:max-w-none print:p-0 print:shadow-none print:ring-0">
        <div className="flex justify-between gap-4 text-center text-[13pt]">
          <div>
            <div className="font-bold uppercase">BCH Đoàn {p.truong.ten}</div>
            <div>***</div>
          </div>
          <div>
            <div className="font-bold underline underline-offset-4">ĐOÀN TNCS HỒ CHÍ MINH</div>
            <div className="mt-2 italic">{ky.diaDanh ? `${ky.diaDanh}, ngày` : "Ngày"} {nay.getDate()} tháng {nay.getMonth() + 1} năm {nay.getFullYear()}</div>
          </div>
        </div>
        <div className="text-center">
          <h1 className="text-[13pt] font-bold uppercase">Báo cáo kết quả thi đua {bc.tuan.ten}</h1>
          <div className="italic">(Từ ngày {ngayVN(bc.tuan.tuNgay)} đến ngày {ngayVN(bc.tuan.denNgay)} · Năm học {p.namHoc.ten})</div>
        </div>

        <section>
          <h2 className="font-bold">I. NHẬN XÉT CHUNG</h2>
          <p className="whitespace-pre-line text-justify">{bc.nhanXetChung || "…"}</p>
        </section>

        <section>
          <h2 className="font-bold">II. NHẬN XÉT CÁC HOẠT ĐỘNG TRONG TUẦN</h2>
          <p className="font-bold">1. Ưu điểm</p><p className="whitespace-pre-line text-justify">{bc.uuDiem || "…"}</p>
          <p className="font-bold">2. Hạn chế</p><p className="whitespace-pre-line text-justify">{bc.hanChe || "…"}</p>
        </section>

        <section>
          <h2 className="font-bold">III. BẢNG XẾP HẠNG THI ĐUA</h2>
          <table className="mt-1 w-full border-collapse text-[13pt] [&_td]:border [&_td]:border-black [&_td]:px-2 [&_td]:py-0.5 [&_th]:border [&_th]:border-black [&_th]:px-2 [&_th]:py-0.5">
            <thead><tr><th className="w-16">Hạng</th><th>Lớp</th><th className="w-24">Điểm</th><th>Ghi chú</th></tr></thead>
            <tbody>
              {xepHang.map((d) => <tr key={d.lopId}><td className="text-center font-bold">{d.hang}</td><td className="text-center">{d.tenLop}</td><td className="text-center">{diemVN(d.diem)}</td><td></td></tr>)}
              {chuaCo.map((d) => <tr key={d.lopId}><td className="text-center">—</td><td className="text-center">{d.tenLop}</td><td></td><td>{d.tinhTrang === "KHONG_CHAM" ? `Không chấm: ${d.lyDoKhongCham ?? ""}` : "Chưa nhập điểm"}</td></tr>)}
            </tbody>
          </table>
          <TopCuoi dong={bc.dong} className="mt-1" />
        </section>

        <section>
          <h2 className="font-bold">IV. KẾ HOẠCH TUẦN{bc.keHoach ? ` (${bc.keHoach.tenTuan.toUpperCase()}: ${ngayVN(bc.keHoach.tuNgay)} – ${ngayVN(bc.keHoach.denNgay)})` : ""}</h2>
          <p className="whitespace-pre-line text-justify">{bc.keHoach?.noiDung || "…"}</p>
        </section>

        <ChuKyBaoCao nguoiLap={bc.nguoiGui ?? (bc.laQuanTri ? p.nguoiDung.hoTen : "")} biThu={ky.biThu} />
        {bc.chuThich && (
          <section className="mt-6 border-t border-black pt-1 text-[11pt]">
            <p className="italic">Chú thích:</p>
            <p className="whitespace-pre-line text-justify">{bc.chuThich}</p>
          </section>
        )}

      </article>
    </div>
  );
}
