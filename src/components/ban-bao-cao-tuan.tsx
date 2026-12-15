import { GHI_CHU_XEP_HANG } from "@/lib/services/thu-hang";
import { ChuKyBaoCao } from "@/components/chu-ky-bao-cao";
import type { BaoCaoTuan } from "@/lib/services/bao-cao";
import type { PhienTruong } from "@/lib/services/xac-thuc";
import { diemVN, ngayVN } from "@/lib/dinh-dang";

/** Văn bản báo cáo tuần đầy đủ (dùng chung cho Xem trước báo cáo tuần và Xuất báo cáo). */
export function BanBaoCaoTuan({ p, bc, ky }: { p: PhienTruong; bc: BaoCaoTuan; ky: { diaDanh: string; biThu: string } }) {
  const xepHang = [...bc.dong].filter((d) => d.hang !== null).sort((a, b) => a.hang! - b.hang!);
  const chuaCo = bc.dong.filter((d) => d.hang === null);
  const nay = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));
  return (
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
        <div className="italic">Từ ngày {ngayVN(bc.tuan.tuNgay)} đến ngày {ngayVN(bc.tuan.denNgay)}</div>
        <div className="italic">Năm học {p.namHoc?.ten}</div>
      </div>

      <section>
        <h2 className="font-bold">I. KẾT QUẢ THI ĐUA CHUNG</h2>
        <p className="whitespace-pre-line text-justify">{bc.nhanXetChung || "…"}</p>
      </section>

      <section>
        <h2 className="font-bold">II. NHẬN XÉT VÀ ĐÁNH GIÁ</h2>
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
        <p className="mt-1 text-justify italic">{GHI_CHU_XEP_HANG}</p>
      </section>

      <section>
        <h2 className="font-bold">IV. KẾ HOẠCH THI ĐUA{bc.keHoach ? ` ${bc.keHoach.tenTuan.toUpperCase()}` : " TUẦN TỚI"}</h2>
        {bc.keHoach && <p className="italic">(Từ ngày {ngayVN(bc.keHoach.tuNgay)} đến ngày {ngayVN(bc.keHoach.denNgay)})</p>}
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
  );
}
