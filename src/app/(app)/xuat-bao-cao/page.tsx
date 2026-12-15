import { NhacXaPhuong } from "@/components/nhac-xa-phuong";
import { KhungThieu } from "@/components/khung-thieu";
import { cauHoiThieu, kiemTraThieu } from "@/lib/services/thieu-so-lieu";
import { TopCuoi } from "@/components/top-cuoi";
import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { baoCaoKy, TEN_LOAI_KY, type LoaiKy, type MucHocSinh } from "@/lib/services/bao-cao-ky";
import { danhSachDot, danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { NutIn } from "@/components/nut-in";
import { ChuKyBaoCao } from "@/components/chu-ky-bao-cao";
import { thongTinKyBaoCao } from "@/lib/services/thong-tin-truong";
import { diemVN, gioVN, ngayVN } from "@/lib/dinh-dang";
import { baoCaoTuan } from "@/lib/services/bao-cao";
import { tenThang } from "@/lib/services/xep-hang";
import { BanBaoCaoTuan } from "@/components/ban-bao-cao-tuan";
import { ChonDieuHuong } from "@/components/chon-dieu-huong";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdGuiBaoCaoKy, hdLuuNhanXetKy, hdTuDienNhanXetKy } from "@/app/actions/bao-cao";
import { noiBatThuHang, type DongLopKy } from "@/lib/services/bao-cao-ky";
import { BieuDoDiemLop, BieuDoDienBien, BieuDoTopCuoi } from "@/components/bieu-do-ky";
import { Icon } from "@/components/bieu-tuong";

function PhanTichThuHang({ dong }: { dong: DongLopKy[] }) {
  const co = dong.filter((d) => d.thuHang.hangCao !== null).sort((a, b) => (a.hang ?? 9999) - (b.hang ?? 9999));
  if (!co.length) return <p className="italic">Chưa có điểm tuần nào trong kỳ này.</p>;
  const o = (n: number) => (n ? hai(n) : "");
  return (
    <>
      <ul className="list-none space-y-0.5">
        {noiBatThuHang(dong).map((x) => (
          <li key={x.khoa}>- {x.ten} nhiều nhất: {x.soTuan ? <><b>{x.lop.join(", ")}</b> ({hai(x.soTuan)} tuần)</> : "không có"}.</li>
        ))}
      </ul>
      <div className="mt-2 overflow-x-auto">
        <table className="bang-in">
          <thead>
            <tr><th rowSpan={2}>Hạng kỳ</th><th rowSpan={2}>Lớp</th><th rowSpan={2}>Số tuần chấm</th><th colSpan={4}>Số tuần</th><th colSpan={2}>Hạng tuần</th></tr>
            <tr><th>Thứ 1</th><th>Top 3</th><th>Xếp cuối</th><th>3 vị trí cuối</th><th>Cao nhất</th><th>Thấp nhất</th></tr>
          </thead>
          <tbody>
            {co.map((d) => (
              <tr key={d.lopId}>
                <td className="text-center font-bold">{d.hang ?? "—"}</td><td className="text-center">{d.tenLop}</td><td className="text-center">{d.soTuan}</td>
                <td className="text-center">{o(d.thuHang.hang1)}</td><td className="text-center">{o(d.thuHang.top3)}</td>
                <td className="text-center">{o(d.thuHang.cuoi)}</td><td className="text-center">{o(d.thuHang.cuoi3)}</td>
                <td className="text-center">{d.thuHang.hangCao}</td><td className="text-center">{d.thuHang.hangThap}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-[11pt] italic">Hạng tuần tính trong từng tuần (bằng điểm thì cùng hạng). &ldquo;Xếp cuối&rdquo; chỉ tính khi tuần có từ 2 mức hạng, &ldquo;3 vị trí cuối&rdquo; khi có trên 3 mức hạng.</p>
      </div>
    </>
  );
}

const hai = (n: number) => String(n).padStart(2, "0");
const lietKe = (r: Record<string, number>) => Object.entries(r).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${hai(n)} ${t.toLowerCase()}`).join("; ");

function BangChiDoan({ dong }: { dong: DongLopKy[] }) {
  const co = dong.filter((d) => d.viecTot + d.viPham + d.hocTapTot + d.hocTapKem > 0);
  if (!co.length) return <p className="italic">Chưa có ghi nhận nào của cờ đỏ trong kỳ này.</p>;
  return (
    <table className="bang-in">
      <thead><tr><th className="w-24">Tập thể lớp</th><th>Việc tốt, học tập tốt</th><th>Vi phạm nền nếp, học tập</th></tr></thead>
      <tbody>
        {co.map((d) => (
          <tr key={d.lopId}>
            <td className="text-center font-bold">{d.tenLop}</td>
            <td>{[lietKe(d.muc.viecTot), lietKe(d.muc.hocTapTot)].filter(Boolean).join("; ")}</td>
            <td>{[lietKe(d.muc.viPham), lietKe(d.muc.hocTapKem)].filter(Boolean).join("; ")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const metadata: Metadata = { title: "Xuất báo cáo" };

const LOAI: LoaiKy[] = ["TUAN", "THANG", "DOT", "HK1", "HK2", "NAM"];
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
  const thang = [...new Set(tuan.map((t) => t.tuNgay.slice(0, 7)))].sort();
  const id = loai === "TUAN" ? (tuan.find((t) => t.id === sp.id) ?? tuanMacDinh(tuan))?.id ?? null
    : loai === "DOT" ? (dot.find((d) => d.id === sp.id) ?? dot[0])?.id ?? null
    : loai === "THANG" ? (thang.find((m) => m === sp.id) ?? tuanMacDinh(tuan)?.tuNgay.slice(0, 7) ?? thang[0]) ?? null : null;
  const bc = (loai === "TUAN" || loai === "DOT" || loai === "THANG") && !id ? null : await baoCaoKy(p, loai, id);
  const tuanDayDu = bc && !bc.chuaGui && loai === "TUAN" && xem === "tong-hop" && id ? await baoCaoTuan(p, id) : null;
  const thieu = bc && coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG") ? await kiemTraThieu(p, loai, id) : [];
  const url = (o: { loai?: string; id?: string | null; xem?: string }) => {
    const q = new URLSearchParams({ loai: o.loai ?? loai, xem: o.xem ?? xem });
    const i = o.id === undefined ? id : o.id;
    if (i) q.set("id", i);
    return `/xuat-bao-cao?${q}`;
  };
  const xepHang = bc ? [...bc.dong].sort((a, b) => (a.hang ?? 9999) - (b.hang ?? 9999)) : [];
  const ky = await thongTinKyBaoCao(p);
  const nay = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));
  const tieuDeVb = xem === "tong-hop" ? "BÁO CÁO KẾT QUẢ THI ĐUA" : xem === "vi-pham" ? "DANH SÁCH HỌC SINH VI PHẠM" : "DANH SÁCH HỌC SINH THỰC HIỆN TỐT";

  return (
    <div className="space-y-4">
      <NhacXaPhuong ky={ky} suaDuoc={coVaiTro(p, "QUAN_TRI_TRUONG")} />
      <div className="the space-y-3 print:hidden">
        <h1 className="text-lg font-bold">Xuất báo cáo</h1>
        <div className="flex flex-col gap-3 sm:flex-row">
          <ChonDieuHuong nhan="Kỳ báo cáo" chon={url({ id: null })} ds={LOAI.map((l) => ({ href: url({ loai: l, id: null }), ten: TEN_LOAI_KY[l] }))} />
          {loai === "TUAN" && id && (
            <ChonDieuHuong nhan="Tuần" chon={url({})} ds={tuan.map((t) => ({ href: url({ id: t.id }), ten: `${t.ten} (${ngayVN(t.tuNgay)} – ${ngayVN(t.denNgay)})` }))} />
          )}
          {loai === "THANG" && id && <ChonDieuHuong nhan="Tháng" chon={url({})} ds={thang.map((m) => ({ href: url({ id: m }), ten: tenThang(m) }))} />}
          {loai === "DOT" && id && <ChonDieuHuong nhan="Đợt thi đua" chon={url({})} ds={dot.map((d) => ({ href: url({ id: d.id }), ten: d.ten }))} />}
          <ChonDieuHuong nhan="Loại báo cáo" chon={url({})} ds={XEM.map((x) => ({ href: url({ xem: x.ma }), ten: x.ten }))} />
        </div>
        {loai === "DOT" && !dot.length && <p className="text-sm text-slate-500">Chưa có đợt thi đua.</p>}
        {bc && !bc.chuaGui && (
          <div className="flex flex-wrap gap-2">
            <NutIn />
            <a className="nut-phu" href={tuanDayDu ? `/api/bao-cao-tuan?tuan=${id}` : `/api/bao-cao-ky?loai=${loai}${id ? `&id=${id}` : ""}`}>Tải Excel</a>
            {loai === "TUAN" && id && bc.laQuanTri && <Link className="nut-phu" href={`/bao-cao?tuan=${id}`}>Sửa nội dung báo cáo tuần</Link>}
          </div>
        )}
        {bc?.laQuanTri && <KhungThieu ds={thieu} />}
        {bc?.laQuanTri && (
          <div className={`flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-sm ${bc.daGui ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"}`}>
            <span className="mr-auto">{bc.daGui ? <>✓ Đã gửi cho GVCN lúc <b>{gioVN(bc.daGui)}</b>. GVCN xem, tải Excel và in được (DS học sinh chỉ lớp mình).</> : "Chưa gửi: GVCN chưa xem được báo cáo này."}</span>
            <FormHanhDong action={hdGuiBaoCaoKy} className="inline" xacNhan={bc.daGui ? undefined : cauHoiThieu(thieu, "gửi báo cáo cho GVCN")}>
              <input type="hidden" name="loai" value={loai} /><input type="hidden" name="id" value={id ?? ""} /><input type="hidden" name="gui" value={bc.daGui ? "0" : "1"} />
              <NutGui className={bc.daGui ? "nut-phu" : "nut-chinh"}>{bc.daGui ? "Thu hồi" : "Gửi cho GVCN"}</NutGui>
            </FormHanhDong>
          </div>
        )}
      </div>

      {bc?.chuaGui && <p className="the text-sm">Đoàn trường chưa gửi báo cáo {bc.tieuDe.toLowerCase()}. Khi được gửi, bạn sẽ xem, tải Excel và in được tại đây.</p>}

      {bc && !bc.chuaGui && bc.laQuanTri && loai !== "TUAN" && xem === "tong-hop" && (
        <section className="the space-y-3 print:hidden">
          <h2 className="font-bold">Nhận xét {bc.tieuDe.toLowerCase()}</h2>
          <FormHanhDong action={hdTuDienNhanXetKy}
            xacNhan={cauHoiThieu(thieu, "tự điền báo cáo") ?? "Viết lại nhận xét chung, ưu điểm, hạn chế theo số liệu các tập thể lớp trong kỳ. Dòng bạn tự nhập thêm được giữ lại. Tiếp tục?"}>
            <input type="hidden" name="loai" value={loai} /><input type="hidden" name="id" value={id ?? ""} />
            <NutGui className="nut-phu"><Icon ten="lap-lanh" /> Tự điền từ số liệu {TEN_LOAI_KY[loai].toLowerCase()}</NutGui>
          </FormHanhDong>
          <FormHanhDong action={hdLuuNhanXetKy} className="space-y-3">
            <input type="hidden" name="loai" value={loai} /><input type="hidden" name="id" value={id ?? ""} />
            <textarea name="noiDung" rows={3} className="o-nhap" maxLength={5000} defaultValue={bc.nhanXet.noiDung} placeholder="Nhận xét chung…" />
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="nhan text-green-700">Ưu điểm</label><textarea name="uuDiem" rows={6} className="o-nhap" maxLength={5000} defaultValue={bc.nhanXet.uuDiem} /></div>
              <div><label className="nhan text-red-700">Hạn chế</label><textarea name="hanChe" rows={6} className="o-nhap" maxLength={5000} defaultValue={bc.nhanXet.hanChe} /></div>
            </div>
            <div><label className="nhan">Chú thích cuối báo cáo</label>
              <textarea name="chuThich" rows={3} className="o-nhap text-sm" maxLength={20000} defaultValue={bc.nhanXet.chuThich} /></div>
            <NutGui className="nut-phu">Lưu nhận xét</NutGui>
          </FormHanhDong>
        </section>
      )}

      {tuanDayDu && <BanBaoCaoTuan p={p} bc={tuanDayDu} ky={ky} />}

      {bc && !bc.chuaGui && !tuanDayDu && (
        <article className="font-van-ban mx-auto max-w-[210mm] space-y-4 bg-white p-[10mm] text-[13pt] leading-relaxed text-black shadow-lg ring-1 ring-slate-200 sm:p-[16mm] print:max-w-none print:p-0 print:shadow-none print:ring-0">
          <div className="flex justify-between gap-4 text-center text-[13pt]">
            <div><div className="font-bold uppercase">BCH Đoàn {p.truong.ten}</div><div>***</div></div>
            <div>
              <div className="font-bold underline underline-offset-4">ĐOÀN TNCS HỒ CHÍ MINH</div>
              <div className="mt-2 italic">{ky.diaDanh ? `${ky.diaDanh}, ngày` : "Ngày"} {nay.getDate()} tháng {nay.getMonth() + 1} năm {nay.getFullYear()}</div>
            </div>
          </div>
          <div className="text-center">
            <h2 className="text-[13pt] font-bold uppercase">{tieuDeVb}</h2>
            <div className="font-bold uppercase">{bc.tieuDe}</div>
            <div className="italic">({loai !== "NAM" && `Năm học ${p.namHoc.ten} · `}{bc.soTuan} tuần{!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH") && xem !== "tong-hop" ? " · lớp chủ nhiệm" : ""})</div>
          </div>

          {xem === "tong-hop" && loai !== "TUAN" && (
            <section>
              <h3 className="font-bold">I. NHẬN XÉT CHUNG</h3>
              <p className="whitespace-pre-line text-justify">{bc.nhanXet.noiDung || "…"}</p>
              <h3 className="font-bold">II. NHẬN XÉT CÁC HOẠT ĐỘNG TRONG {bc.tieuDe.toUpperCase()}</h3>
              <p className="font-bold">1. Ưu điểm</p><p className="whitespace-pre-line text-justify">{bc.nhanXet.uuDiem || "…"}</p>
              <p className="font-bold">2. Hạn chế</p><p className="whitespace-pre-line text-justify">{bc.nhanXet.hanChe || "…"}</p>
            </section>
          )}
          {xem === "tong-hop" && loai !== "TUAN" && <h3 className="font-bold">III. BẢNG XẾP HẠNG THI ĐUA</h3>}
          {xem === "tong-hop" && (
            <div className="overflow-x-auto">
              <table className="bang-in">
                <thead>
                  <tr><th rowSpan={2}>Hạng</th><th rowSpan={2}>Lớp</th><th rowSpan={2}>{loai === "TUAN" ? "Điểm" : "Tổng điểm"}</th><th colSpan={2}>Nền nếp</th><th colSpan={2}>Học tập</th><th rowSpan={2}>Điểm cộng / trừ</th></tr>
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
              <TopCuoi dong={bc.dong} className="mt-1" />
              {loai !== "TUAN" && <p className="mt-1 text-[13pt] italic">Tổng điểm = cộng điểm các tuần lớp có điểm; bằng điểm thì cùng hạng.</p>}
            </div>
          )}
          {xem === "tong-hop" && loai !== "TUAN" && (
            <section>
              <h3 className="font-bold">IV. THỐNG KÊ THEO TẬP THỂ LỚP</h3>
              <BangChiDoan dong={bc.dong} />
            </section>
          )}
          {xem === "tong-hop" && loai !== "TUAN" && (
            <section>
              <h3 className="font-bold">V. PHÂN TÍCH THỨ HẠNG QUA CÁC TUẦN</h3>
              <PhanTichThuHang dong={bc.dong} />
              <BieuDoDiemLop dong={bc.dong} />
              <BieuDoTopCuoi dong={bc.dong} />
              <BieuDoDienBien ds={bc.dienBien} />
            </section>
          )}
          {xem === "vi-pham" && <BangHocSinh ds={bc.viPham} am />}
          {xem === "tot" && <BangHocSinh ds={bc.tot} am={false} />}

          <ChuKyBaoCao nguoiLap={bc.nguoiGui ?? (bc.laQuanTri ? p.nguoiDung.hoTen : "")} biThu={ky.biThu} />
          {xem === "tong-hop" && loai !== "TUAN" && bc.nhanXet.chuThich && (
            <section className="mt-6 border-t border-black pt-1 text-[11pt]">
              <p className="italic">Chú thích:</p>
              <p className="whitespace-pre-line text-justify">{bc.nhanXet.chuThich}</p>
            </section>
          )}
        </article>
      )}
    </div>
  );
}
