import { KhungThieu } from "@/components/khung-thieu";
import { cauHoiThieu, kiemTraThieu } from "@/lib/services/thieu-so-lieu";
import { TopCuoi } from "@/components/top-cuoi";
import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { baoCaoTuan, type MucThongKe } from "@/lib/services/bao-cao";
import { danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { ChonTuan } from "@/components/chon-tuan";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdGuiBaoCao, hdGuiPhanHoi, hdLuuNhanXetChung, hdTraLoiPhanHoi, hdTuDienNhanXet } from "@/app/actions/bao-cao";
import { diemVN, gioVN, ngayVN } from "@/lib/dinh-dang";
import { docMauBaoCao } from "@/lib/services/mau-bao-cao";
import { KhoiMauBaoCao } from "@/components/khoi-mau-bao-cao";
import { Icon } from "@/components/bieu-tuong";
import { KhoiChotTuan } from "@/components/khoi-chot-tuan";
import { trangThaiChot, tuanTruocChuaChot } from "@/lib/services/chot-tuan";
import * as dbs from "@/lib/services/dong-bo-sheet";
import { nguCanh } from "@/lib/services/phan-quyen";
import { after } from "next/server";

export const metadata: Metadata = { title: "Báo cáo tuần" };


function KhoiGui({ tuanId, daGui, nguoiGui, xacNhan }: { tuanId: string; daGui: string | null; nguoiGui: string | null; xacNhan?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-sm ${daGui ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"}`}>
      <span className="mr-auto">{daGui ? <>✓ Đã gửi cho GVCN lúc <b>{gioVN(daGui)}</b>{nguoiGui ? ` (${nguoiGui})` : ""}. Nội dung sửa sau đó GVCN thấy ngay.</> : "Chưa gửi: GVCN chưa xem được báo cáo tuần này. Lưu nhận xét xong thì bấm Gửi."}</span>
      <FormHanhDong action={hdGuiBaoCao} className="inline" xacNhan={daGui ? undefined : xacNhan}>
        <input type="hidden" name="tuanId" value={tuanId} /><input type="hidden" name="gui" value={daGui ? "0" : "1"} />
        <NutGui className={daGui ? "nut-phu" : "nut-chinh"}>{daGui ? "Thu hồi" : "Gửi báo cáo cho GVCN"}</NutGui>
      </FormHanhDong>
    </div>
  );
}

function KhoiThongKe({ tieuDe, ds, mau }: { tieuDe: string; ds: MucThongKe[]; mau: string }) {
  if (!ds.length) return null;
  return (
    <div>
      <div className={`text-xs font-semibold ${mau}`}>{tieuDe} ({ds.reduce((a, x) => a + x.soLan, 0)})</div>
      <ul className="ml-4 list-disc text-sm">
        {ds.map((x, i) => <li key={i}><b>{x.hoTen}</b>: {x.noiDung}{x.soLan > 1 ? ` ×${x.soLan}` : ""} <span className="text-slate-400">({x.diem > 0 ? "+" : ""}{diemVN(String(x.diem))})</span></li>)}
      </ul>
    </div>
  );
}

export default async function TrangBaoCao({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "GVCN")) return <p className="the text-sm">Bạn không có quyền xem báo cáo.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const ds = await danhSachTuan(p);
  if (!ds.length) return <p className="the text-sm">Chưa có tuần nào.</p>;
  const { tuan } = await searchParams;
  const chon = ds.find((t) => t.id === tuan) ?? tuanMacDinh(ds)!;
  const bc = await baoCaoTuan(p, chon.id);
  const mau = bc.laQuanTri ? await docMauBaoCao(p) : null;
  const thieu = coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG") ? await kiemTraThieu(p, "TUAN", chon.id) : [];
  if (bc.chuaGui) return (
    <div className="space-y-4">
      <div className="the space-y-3"><h1 className="text-lg font-bold">Báo cáo tuần</h1><ChonTuan ds={ds} chon={chon.id} /></div>
      <p className="the text-sm">Đoàn trường chưa gửi báo cáo {bc.tuan.ten}. Khi báo cáo được gửi, bạn sẽ xem được báo cáo chung và chi tiết lớp chủ nhiệm tại đây.</p>
    </div>
  );
  const [chot, truoc] = bc.laQuanTri ? await Promise.all([trangThaiChot(p, chon.id), tuanTruocChuaChot(p, chon.id)]) : [null, null];
  if (bc.laQuanTri) {
    // Quản trị mở báo cáo tuần: đồng bộ Google Sheets ngầm (bỏ qua nếu chưa kết nối hoặc đang có yêu cầu chờ).
    after(async () => {
      try {
        if (await dbs.yeuCauSauNhapDiem(p, chon.id)) await dbs.chayYeuCau(nguCanh(p) as Parameters<typeof dbs.chayYeuCau>[0]);
      } catch { /* lịch hằng ngày chạy lại */ }
    });
  }
  const coDiem = bc.dong.filter((d) => d.tinhTrang === "CO_DIEM").length;
  const xepHang = [...bc.dong].filter((d) => d.hang !== null).sort((a, b) => a.hang! - b.hang!);
  const chiTiet = bc.dong.filter((d) => d.xemChiTiet);
  return (
    <div className="space-y-4">
      <div className="the space-y-3 print:hidden">
        <h1 className="text-lg font-bold">Báo cáo tuần</h1>
        <ChonTuan ds={ds} chon={chon.id} />
        <div className="flex flex-wrap gap-2">
          <Link className="nut-chinh" href={`/bao-cao/xem-truoc?tuan=${chon.id}`}>Xem trước bản in</Link>
          <a className="nut-phu" href={`/api/bao-cao-tuan?tuan=${chon.id}`}>Tải Excel</a>
          <Link className="nut-phu" href={`/ke-hoach?tuan=${chon.id}`}>Kế hoạch tuần</Link>
          <Link className="nut-phu" href="/xep-hang">Xếp hạng đợt, kỳ, năm</Link>
        </div>
        {bc.laQuanTri && <KhungThieu ds={thieu} />}
        {truoc && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <Icon ten="canh-bao" /> <span className="mr-auto">Cần chốt báo cáo {truoc.ten} trước.</span>
            <Link className="nut-phu nut-nho" href={`/bao-cao?tuan=${truoc.id}`}>Mở {truoc.ten}</Link>
          </div>
        )}
        {chot && !truoc && <KhoiChotTuan tuanId={bc.tuan.id} tenTuan={bc.tuan.ten} tt={chot} soChua={bc.dong.filter((d) => !d.tinhTrang).length} />}
        {bc.laQuanTri && !truoc && <KhoiGui tuanId={bc.tuan.id} daGui={bc.daGui} nguoiGui={bc.nguoiGui} xacNhan={cauHoiThieu(thieu, "gửi báo cáo cho GVCN")} />}
      </div>

      <section className="the an-khi-gop-y space-y-2">
        <h2 className="text-lg font-bold">Báo cáo thi đua {bc.tuan.ten} ({ngayVN(bc.tuan.tuNgay)} – {ngayVN(bc.tuan.denNgay)})</h2>
        <p className="text-sm text-slate-500">{p.truong.ten} · Đã chấm {coDiem}/{bc.dong.length} lớp{bc.tuan.trangThai === "DA_CHOT" ? " · Đã chốt" : ""}</p>
        <h3 className="pt-2 font-semibold">I. Nhận xét chung · II. Nhận xét các hoạt động trong tuần</h3>
        {bc.laQuanTri && (
          <FormHanhDong action={hdTuDienNhanXet} className="print:hidden"
            xacNhan={cauHoiThieu(thieu, "tự điền báo cáo") ?? "Viết lại nhận xét chung, ưu điểm, hạn chế và chú thích từ số liệu chấm của tuần. Các dòng bạn tự nhập thêm được giữ lại. Tiếp tục?"}>
            <input type="hidden" name="tuanId" value={bc.tuan.id} />
            <NutGui className="nut-phu"><Icon ten="lap-lanh" /> Tự điền từ số liệu tuần</NutGui>
            <p className="mt-1 text-xs text-slate-500">Lấy từ điểm, xếp hạng, việc tốt, vi phạm, điểm học tập (vd 03 điểm 10¹) do cờ đỏ ghi nhận; họ tên – lớp ghi ở phần chú thích cuối báo cáo. Có thể nhập thêm ý rồi bấm lại: máy sẽ sắp xếp lại phần số liệu và giữ ý bạn nhập.</p>
          </FormHanhDong>
        )}
        {mau && <KhoiMauBaoCao m={mau} />}
        {bc.laQuanTri ? (
          <FormHanhDong action={hdLuuNhanXetChung} className="space-y-3 print:hidden">
            <input type="hidden" name="tuanId" value={bc.tuan.id} />
            <label className="nhan">I. Nhận xét chung</label>
            <textarea name="noiDung" rows={3} className="o-nhap" maxLength={5000} defaultValue={bc.nhanXetChung}
              placeholder="Tình hình chung của tuần: nền nếp, học tập, các lớp tiêu biểu, lớp cần nhắc nhở…" />
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="nhan text-green-700">II.1. Ưu điểm</label><textarea name="uuDiem" rows={6} className="o-nhap" maxLength={5000} defaultValue={bc.uuDiem} /></div>
              <div><label className="nhan text-red-700">II.2. Hạn chế</label><textarea name="hanChe" rows={6} className="o-nhap" maxLength={5000} defaultValue={bc.hanChe} /></div>
            </div>
            <div><label className="nhan">Chú thích cuối báo cáo (họ tên – lớp)</label>
              <textarea name="chuThich" rows={4} className="o-nhap text-sm" maxLength={20000} defaultValue={bc.chuThich} placeholder="¹ Điểm 10: Nguyễn Văn An – 10A1; …" /></div>
            <NutGui className="nut-phu">Lưu nhận xét</NutGui>
          </FormHanhDong>
        ) : null}
        <div className={`space-y-2 text-sm ${bc.laQuanTri ? "hidden print:block" : ""}`}>
          <p className="whitespace-pre-line">{bc.nhanXetChung || "Chưa có nhận xét chung."}</p>
          {bc.uuDiem && <p className="whitespace-pre-line"><b className="text-green-700">Ưu điểm:</b> {bc.uuDiem}</p>}
          {bc.hanChe && <p className="whitespace-pre-line"><b className="text-red-700">Hạn chế:</b> {bc.hanChe}</p>}
          {bc.chuThich && <div className="border-t border-slate-200 pt-2 text-xs text-slate-600"><b>Chú thích:</b><p className="whitespace-pre-line">{bc.chuThich}</p></div>}
        </div>
      </section>

      <section className="the an-khi-gop-y p-0">
        <div className="px-4 pt-3 font-bold">III. Bảng xếp hạng thi đua</div>
        <div className="overflow-x-auto">
          <table className="bang">
            <thead><tr><th>Hạng</th><th>Lớp</th><th className="text-right">Điểm</th></tr></thead>
            <tbody>
              {xepHang.map((d) => <tr key={d.lopId}><td className="font-bold">{d.hang}</td><td>{d.tenLop}</td><td className="text-right font-semibold">{diemVN(d.diem)}</td></tr>)}
              {bc.dong.filter((d) => d.hang === null).map((d) => (
                <tr key={d.lopId} className="text-slate-400"><td>—</td><td>{d.tenLop}</td><td className="text-right">{d.tinhTrang === "KHONG_CHAM" ? "Không chấm" : "Chưa nhập"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <TopCuoi dong={bc.dong} className="space-y-1 px-4 py-3 text-sm" />
      </section>

      {chiTiet.map((d) => (
        <section key={d.lopId} className="the an-khi-gop-y space-y-3 break-inside-avoid">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-bold">Lớp {d.tenLop}</h3>
            <span className="text-sm">{d.tinhTrang === "CO_DIEM" ? <>Điểm <b>{diemVN(d.diem)}</b> · Hạng <b>{d.hang}</b></> : d.tinhTrang === "KHONG_CHAM" ? `Không chấm: ${d.lyDoKhongCham}` : "Chưa nhập điểm"}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <KhoiThongKe tieuDe="Việc tốt" ds={d.thongKe.viecTot} mau="text-green-700" />
            <KhoiThongKe tieuDe="Vi phạm nền nếp" ds={d.thongKe.viPham} mau="text-red-700" />
            <KhoiThongKe tieuDe="Học tập: điểm cao, thành tích" ds={d.thongKe.hocTapTot} mau="text-green-700" />
            <KhoiThongKe tieuDe="Học tập: điểm kém" ds={d.thongKe.hocTapKem} mau="text-red-700" />
          </div>
          {!d.thongKe.viecTot.length && !d.thongKe.viPham.length && !d.thongKe.hocTapTot.length && !d.thongKe.hocTapKem.length && (
            <p className="text-sm text-slate-400">Không có ghi nhận nào trong tuần.</p>
          )}

        </section>
      ))}

      {bc.keHoach && (
        <section className="the an-khi-gop-y space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-bold">IV. Kế hoạch tuần – {bc.keHoach.tenTuan} ({ngayVN(bc.keHoach.tuNgay)} – {ngayVN(bc.keHoach.denNgay)})</h2>
            <Link className="text-sm text-doan print:hidden" href={`/ke-hoach?tuan=${bc.keHoach.tuanId}`}>{bc.laQuanTri ? "Nhập / sửa kế hoạch" : "Xem và góp ý"}</Link>
          </div>
          <p className="whitespace-pre-line text-sm">{bc.keHoach.noiDung || "Chưa có kế hoạch."}</p>
        </section>
      )}

      <details className="xem-gop-y the p-0 print:hidden" id="gop-y">
        <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3 font-bold">
          <span><Icon ten="chat" /> Xem góp ý của giáo viên ({bc.gopY.length})</span>
          <span className="text-xs font-normal text-doan">thu gọn / mở</span>
        </summary>
        <div className="space-y-3 border-t border-slate-100 px-4 py-3">
          {!bc.gopY.length && <p className="text-sm text-slate-500">Chưa có góp ý nào cho báo cáo tuần này.</p>}
          {bc.gopY.map((g) => {
            const cuaToi = g.nguoiGui === p.nguoiDung.hoTen;
            return (
              <div key={g.id} className="space-y-1">
                <div className={`flex ${cuaToi ? "justify-end" : ""}`}>
                  <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${cuaToi ? "rounded-br-sm bg-blue-600 text-white" : "rounded-bl-sm bg-slate-100"}`}>
                    <div className={`text-xs ${cuaToi ? "text-blue-100" : "text-slate-500"}`}>
                      <b className={cuaToi ? "text-white" : "text-slate-800"}>{g.nguoiGui}</b> · {g.vaiTroGui === "BGH" ? "BGH" : `GVCN ${g.tenLop}`} · {gioVN(g.guiLuc)}
                    </div>
                    <p className="whitespace-pre-line">{g.noiDung}</p>
                  </div>
                </div>
                {g.traLoi && (
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-green-50 px-3 py-2 text-sm ring-1 ring-green-200">
                      <div className="text-xs text-slate-500"><b className="text-slate-800">{g.nguoiTraLoi}</b> · Đoàn trường{g.traLoiLuc ? ` · ${gioVN(g.traLoiLuc)}` : ""}{g.trangThai === "KHONG_CHAP_NHAN" ? " · Không chấp nhận" : ""}</div>
                      <p className="whitespace-pre-line">{g.traLoi}</p>
                    </div>
                  </div>
                )}
                {bc.laQuanTri && !g.traLoi && (
                  <details className="ml-auto max-w-[85%]">
                    <summary className="cursor-pointer text-right text-xs text-doan">Trả lời {g.nguoiGui}</summary>
                    <FormHanhDong action={hdTraLoiPhanHoi} className="mt-1 space-y-2">
                      <input type="hidden" name="id" value={g.id} />
                      <textarea name="traLoi" rows={2} className="o-nhap" required maxLength={2000} />
                      <div className="flex flex-wrap justify-end gap-2">
                        <select name="trangThai" className="o-nhap w-auto" defaultValue="DA_XU_LY">
                          <option value="DA_XU_LY">Đã xử lý</option><option value="KHONG_CHAP_NHAN">Không chấp nhận</option>
                        </select>
                        <NutGui className="nut-phu">Gửi</NutGui>
                      </div>
                    </FormHanhDong>
                  </details>
                )}
              </div>
            );
          })}
          {(bc.lopGvcn.length > 0 || coVaiTro(p, "BGH")) && (
            <FormHanhDong action={hdGuiPhanHoi} xoaSauKhiXong className="space-y-2 border-t border-slate-100 pt-3">
              <input type="hidden" name="tuanId" value={bc.tuan.id} />
              {bc.lopGvcn.length === 1 && !coVaiTro(p, "BGH") ? <input type="hidden" name="lopId" value={bc.lopGvcn[0]} /> : (
                <select name="lopId" className="o-nhap" required defaultValue={bc.lopGvcn[0] ?? ""}>
                  <option value="" disabled>Góp ý về lớp…</option>
                  {bc.dong.filter((d) => coVaiTro(p, "BGH") || bc.lopGvcn.includes(d.lopId)).map((d) => <option key={d.lopId} value={d.lopId}>Lớp {d.tenLop}</option>)}
                </select>
              )}
              <textarea name="noiDung" rows={2} className="o-nhap" required maxLength={2000} placeholder="Ý kiến của bạn về báo cáo tuần (giáo viên khác cũng xem được)" />
              <NutGui className="nut-chinh">Gửi góp ý</NutGui>
            </FormHanhDong>
          )}
        </div>
      </details>
      {!bc.laQuanTri && !bc.lopGvcn.length && <p className="text-sm text-slate-500">Chi tiết từng lớp chỉ hiện cho quản trị và GVCN của lớp.</p>}
    </div>
  );
}
