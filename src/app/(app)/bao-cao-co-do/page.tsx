import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { baoCaoCoDo } from "@/lib/services/bao-cao-co-do";
import { danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { thongTinKyBaoCao } from "@/lib/services/thong-tin-truong";
import { ChonDieuHuong } from "@/components/chon-dieu-huong";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { NutIn } from "@/components/nut-in";
import { hdGuiBaoCaoCoDo } from "@/app/actions/bao-cao";
import { diemVN, gioVN, ngayVN, thuVN } from "@/lib/dinh-dang";
import { chuThichTheoMuc } from "@/lib/services/thu-hang";

export const metadata: Metadata = { title: "Báo cáo từ cờ đỏ" };

export default async function TrangBaoCaoCoDo({ searchParams }: { searchParams: Promise<{ tuan?: string; lop?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "CO_DO", "GVCN")) return <p className="the text-sm">Bạn không có quyền xem trang này.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const dsTuan = await danhSachTuan(p);
  if (!dsTuan.length) return <p className="the text-sm">Chưa có tuần nào.</p>;
  const sp = await searchParams;
  const tuan = dsTuan.find((t) => t.id === sp.tuan) ?? tuanMacDinh(dsTuan)!;
  const bc = await baoCaoCoDo(p, tuan.id);
  const chon = bc.ds.find((x) => x.lopId === sp.lop) ?? bc.ds[0];
  const ky = await thongTinKyBaoCao(p);
  const nay = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));
  const laCoDoThuan = coVaiTro(p, "CO_DO") && !coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH");
  const url = (t: string, l?: string) => `/bao-cao-co-do?tuan=${t}${l ? `&lop=${l}` : ""}`;
  const tot = chon?.ghiNhan.filter((g) => g.diem > 0) ?? [];
  const xau = chon?.ghiNhan.filter((g) => g.diem < 0) ?? [];
  const hai = (n: number) => String(n).padStart(2, "0");
  const thuong = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  // Gộp theo nội dung: số lượt + tên học sinh (ghi cho cả lớp = "tập thể lớp"), nhiều lượt trước.
  const gop = (ds: typeof tot) => {
    const m = new Map<string, { noiDung: string; n: number; ten: string[] }>();
    for (const g of ds) {
      const x = m.get(g.noiDung) ?? { noiDung: thuong(g.noiDung), n: 0, ten: [] };
      x.n++;
      const ten = g.caLop ? "tập thể lớp" : g.hoTen;
      if (!x.ten.includes(ten)) x.ten.push(ten);
      m.set(g.noiDung, x);
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  };
  const tongPhan = (ph: string) => Math.round((chon?.ghiNhan.filter((g) => g.phan === ph).reduce((a, g) => a + g.diem, 0) ?? 0) * 100) / 100;
  const va = (ds: string[]) => ds.length <= 1 ? (ds[0] ?? "") : `${ds.slice(0, -1).join(", ")} và ${ds[ds.length - 1]}`;
  const nhomTot = gop(tot);
  const ctTot = chon ? chuThichTheoMuc(tot.filter((g) => !g.caLop).map((g) => ({ noiDung: g.noiDung, hoTen: g.hoTen, tenLop: chon.tenLop }))) : "";
  const coNn = xau.some((g) => g.phan === "NEN_NEP"), coHt = xau.some((g) => g.phan === "HOC_TAP");
  const phanXau = coNn && coHt ? "nền nếp, học tập" : coHt ? "học tập" : "nền nếp";
  const coDau = (v: number) => `${v > 0 ? "+" : ""}${diemVN(String(v))}`;

  return (
    <div className="space-y-4">
      <div className="the space-y-3 print:hidden">
        <h1 className="text-lg font-bold">Báo cáo từ cờ đỏ</h1>
        <div className="flex flex-col gap-3 sm:flex-row">
          <ChonDieuHuong nhan="Tuần" chon={url(tuan.id)} ds={dsTuan.map((t) => ({ href: url(t.id), ten: `${t.ten} (${ngayVN(t.tuNgay)} – ${ngayVN(t.denNgay)})` }))} />
          {bc.ds.length > 1 && chon && (
            <ChonDieuHuong nhan="Lớp được chấm" chon={url(tuan.id, chon.lopId)}
              ds={bc.ds.map((x) => ({ href: url(tuan.id, x.lopId), ten: `Lớp ${x.tenLop} (cờ đỏ ${x.tenLopCham})${x.daGui ? " · đã gửi" : " · chưa gửi"}` }))} />
          )}
        </div>
        {chon && (
          <>
            <div className="flex flex-wrap gap-2">
              <NutIn />
              {chon.guiDuoc && <Link className="nut-phu" href={`/nhap-diem?tuan=${tuan.id}`}>Sửa ghi nhận / điểm tuần</Link>}
            </div>
            {chon.guiDuoc && (
              <div className={`flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-sm ${chon.daGui ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"}`}>
                <span className="mr-auto">{chon.daGui ? <>✓ Đã gửi lúc <b>{gioVN(chon.daGui)}</b>{chon.nguoiGui ? ` (${chon.nguoiGui})` : ""}. Đoàn trường và GVCN lớp {chon.tenLop} đã đọc được; sửa sau đó họ thấy ngay.</>
                  : `Chưa gửi: Đoàn trường và GVCN lớp ${chon.tenLop} chưa đọc được. Xem lại báo cáo bên dưới rồi bấm Gửi.`}</span>
                <FormHanhDong action={hdGuiBaoCaoCoDo} className="inline">
                  <input type="hidden" name="tuanId" value={tuan.id} /><input type="hidden" name="lopId" value={chon.lopId} /><input type="hidden" name="gui" value={chon.daGui ? "0" : "1"} />
                  <NutGui className={chon.daGui ? "nut-phu" : "nut-chinh"}>{chon.daGui ? "Thu hồi" : "Gửi báo cáo (Đoàn trường, GVCN)"}</NutGui>
                </FormHanhDong>
              </div>
            )}
          </>
        )}
      </div>

      {!chon && (
        <p className="the text-sm">
          {laCoDoThuan ? "Tuần này lớp bạn chưa được phân công chấm lớp nào." : coVaiTro(p, "GVCN") && !coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH")
            ? "Cờ đỏ chưa gửi báo cáo tuần này của lớp bạn chủ nhiệm." : "Chưa có báo cáo cờ đỏ nào được gửi trong tuần này."}
        </p>
      )}

      {chon && (
        <article className="font-van-ban mx-auto max-w-[210mm] space-y-3 bg-white p-[10mm] text-[13pt] leading-relaxed text-black shadow-lg ring-1 ring-slate-200 sm:p-[16mm] print:max-w-none print:p-0 print:shadow-none print:ring-0">
          <div className="flex justify-between gap-4 text-center text-[13pt]">
            <div><div className="uppercase">BCH Đoàn trường {p.truong.ten}</div><div className="font-bold">ĐỘI CỜ ĐỎ LỚP {chon.tenLopCham}</div><div>***</div></div>
            <div className="font-bold underline underline-offset-4">ĐOÀN TNCS HỒ CHÍ MINH</div>
          </div>
          <div className="text-center">
            <h2 className="text-[13pt] font-bold uppercase">Báo cáo thi đua {bc.tuan.ten}</h2>
            <div className="italic">(Từ ngày {ngayVN(bc.tuan.tuNgay)} đến ngày {ngayVN(bc.tuan.denNgay)})</div>
          </div>
          <p>Đội cờ đỏ lớp {chon.tenLopCham}{chon.nguoiCham.length ? <> gồm {hai(chon.nguoiCham.length)} thành viên: {va(chon.nguoiCham)}</> : ""}.</p>
          <p>Lớp được kiểm tra: <b>{chon.tenLop}</b>.</p>
          <p className="font-bold">I. NHẬN XÉT CHUNG</p>
          <p>Trong {bc.tuan.ten.toLowerCase()} (từ ngày {ngayVN(bc.tuan.tuNgay)} đến ngày {ngayVN(bc.tuan.denNgay)}), đội cờ đỏ lớp {chon.tenLopCham} đã tiến hành theo dõi, kiểm tra và chấm điểm thi đua đối với lớp {chon.tenLop}.</p>
          {chon.tinhTrang === "KHONG_CHAM" ? <p>Tuần này lớp không chấm{chon.lyDoKhongCham ? ` (${chon.lyDoKhongCham})` : ""}.</p> : (<>
            <p>Kết quả thi đua trong tuần như sau:</p>
            <ul className="list-disc pl-10">
              {bc.diemGoc !== 0 ? (<>
                <li>Điểm nền nếp: {diemVN(String(Math.round((bc.gocNenNep + tongPhan("NEN_NEP")) * 100) / 100))} điểm.</li>
                <li>Điểm học tập: {diemVN(String(Math.round((bc.gocHocTap + tongPhan("HOC_TAP")) * 100) / 100))} điểm.</li>
              </>) : (<>
                <li>Điểm nền nếp: {coDau(tongPhan("NEN_NEP"))} điểm.</li>
                <li>Điểm học tập: {coDau(tongPhan("HOC_TAP"))} điểm.</li>
              </>)}
              <li>Tổng điểm: <b>{chon.tinhTrang === "CO_DIEM" ? `${diemVN(chon.diem)} điểm` : "chưa nhập"}</b>.</li>
            </ul>
          </>)}
          <p>
            {chon.ghiNhan.length === 0 ? "Trong tuần, lớp không có ghi nhận nào." : <>
              Trong tuần, lớp có {[tot.length > 0 && `${hai(tot.length)} lượt việc tốt và thành tích học tập`, xau.length > 0 && `${hai(xau.length)} lượt vi phạm về ${phanXau}`].filter(Boolean).join(", đồng thời có ")}.
              {nhomTot.length > 0 && <> Cụ thể, lớp có {va(nhomTot.map((x) => `${hai(x.n)} lượt ${x.noiDung}`))}{ctTot && <sup>1</sup>}.</>}
            </>}
          </p>
          <p className="font-bold">II. NHẬN XÉT CÁC HOẠT ĐỘNG TRONG TUẦN</p>
          {([["1. Ưu điểm", tot, chon.uuDiem, "nền nếp và việc tốt"], ["2. Hạn chế", xau, chon.hanChe, "nền nếp"]] as const).map(([ten, ds, them, nhanNn]) => (
            <div key={ten}>
              <p className="font-bold">{ten}</p>
              <ul className="list-disc pl-10">
                {ds.length === 0 && !them && <li>Không có.</li>}
                {(["NEN_NEP", "HOC_TAP"] as const).map((ph) => {
                  const g = gop(ds.filter((x) => x.phan === ph));
                  return g.length > 0 && <li key={ph}>Về {ph === "NEN_NEP" ? nhanNn : "học tập"}: {g.map((x) => `Có ${hai(x.n)} lượt ${x.noiDung}, gồm: ${va(x.ten)}`).join("; ")}.</li>;
                })}
                {them && <li className="whitespace-pre-line">{them}</li>}
              </ul>
            </div>
          ))}
          {chon.ghiNhan.length > 0 && <p className="font-bold">III. CHI TIẾT GHI NHẬN</p>}
          {[["Việc tốt, thành tích", tot], ["Vi phạm", xau]].map(([ten, ds]) => (ds as typeof tot).length > 0 && (
            <div key={ten as string}>
              <p className="font-bold">{ten as string} ({(ds as typeof tot).length})</p>
              <table className="bang-in">
                <thead><tr><th className="w-24">Ngày</th><th>Học sinh</th><th>Nội dung</th><th className="w-16">Điểm</th></tr></thead>
                <tbody>
                  {(ds as typeof tot).map((g, i) => (
                    <tr key={i}><td className="text-center">{thuVN(g.ngay).replace("Thứ ", "T").replace("Chủ nhật", "CN")} {ngayVN(g.ngay).slice(0, 5)}</td>
                      <td>{g.hoTen}</td><td>{g.noiDung}{g.ghiChu ? ` (${g.ghiChu})` : ""}</td><td className="text-center">{g.diem > 0 ? "+" : ""}{diemVN(String(g.diem))}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <div className="pt-4 break-inside-avoid">
            <p className="text-right italic">{ky.diaDanh ? `${ky.diaDanh}, ngày` : "Ngày"} {nay.getDate()} tháng {nay.getMonth() + 1} năm {nay.getFullYear()}</p>
            <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-8 text-center">
              {(chon.nguoiCham.length ? chon.nguoiCham : [chon.nguoiGui ?? ""]).map((ten, i) => (
                <div key={i}>
                  <div className="font-bold">CỜ ĐỎ {i + 1} - LỚP {chon.tenLopCham}</div>
                  <div className="h-20" />
                  <div className="font-bold">{ten}</div>
                </div>
              ))}
            </div>
          </div>
          {ctTot && (
            <section className="mt-6 border-t border-black pt-1 text-[11pt]">
              <p className="italic">Chú thích:</p>
              <p className="text-justify"><sup>1</sup> {ctTot}.</p>
            </section>
          )}
        </article>
      )}
    </div>
  );
}
