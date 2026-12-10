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
            <div><div className="font-bold uppercase">BCH Đoàn {p.truong.ten}</div><div className="font-bold">ĐỘI CỜ ĐỎ LỚP {chon.tenLopCham}</div><div>***</div></div>
            <div className="font-bold underline underline-offset-4">ĐOÀN TNCS HỒ CHÍ MINH</div>
          </div>
          <div className="text-center">
            <h2 className="text-[13pt] font-bold uppercase">Báo cáo kết quả kiểm tra lớp {chon.tenLop}</h2>
            <div className="italic">{bc.tuan.ten} (từ {ngayVN(bc.tuan.tuNgay)} đến {ngayVN(bc.tuan.denNgay)})</div>
          </div>
          <p><b>Người kiểm tra:</b> {chon.nguoiCham.length ? chon.nguoiCham.join(", ") : `cờ đỏ lớp ${chon.tenLopCham}`}</p>
          <p><b>Điểm tuần:</b> {chon.tinhTrang === "CO_DIEM" ? <b>{diemVN(chon.diem)}</b> : chon.tinhTrang === "KHONG_CHAM" ? `Không chấm (${chon.lyDoKhongCham ?? ""})` : "chưa nhập"}</p>
          {chon.uuDiem && <p className="whitespace-pre-line"><b>Ưu điểm:</b> {chon.uuDiem}</p>}
          {chon.hanChe && <p className="whitespace-pre-line"><b>Hạn chế:</b> {chon.hanChe}</p>}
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
          {!chon.ghiNhan.length && <p className="italic">Không có ghi nhận nào trong tuần.</p>}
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
        </article>
      )}
    </div>
  );
}
