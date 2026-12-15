import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { docKeHoach } from "@/lib/services/bao-cao";
import { danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { ChonTuan } from "@/components/chon-tuan";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdGopYKeHoach, hdLuuKeHoach } from "@/app/actions/bao-cao";
import { gioVN, ngayVN } from "@/lib/dinh-dang";
import { ONgay } from "@/components/o-ngay";

export const metadata: Metadata = { title: "Kế hoạch tuần" };

export default async function TrangKeHoach({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const p = await batBuocDangNhap();
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const ds = await danhSachTuan(p);
  if (!ds.length) return <p className="the text-sm">Chưa có tuần nào.</p>;
  const { tuan } = await searchParams;
  const chon = ds.find((t) => t.id === tuan) ?? tuanMacDinh(ds)!;
  const kh = await docKeHoach(p, chon.id);
  const han = kh.hanGopY ? gioVN(kh.hanGopY) : null; // "dd/mm/yyyy HH:MM"
  const hetHan = kh.hetHanGopY;
  const nhanHan = han ? `${han.slice(11)} ngày ${han.slice(0, 10)}` : null;
  return (
    <div className="space-y-4">
      <div className="the space-y-3">
        <h1 className="text-lg font-bold">Kế hoạch tuần</h1>
        <ChonTuan ds={ds} chon={chon.id} />
      </div>
      <section className="the space-y-3">
        <h2 className="font-bold">Kế hoạch {kh.tuan.ten} ({ngayVN(kh.tuan.tuNgay)} – {ngayVN(kh.tuan.denNgay)})</h2>
        {kh.suaDuoc ? (
          <FormHanhDong action={hdLuuKeHoach} className="space-y-3">
            <input type="hidden" name="tuanId" value={kh.tuan.id} />
            <textarea name="noiDung" rows={8} className="o-nhap" maxLength={10000} defaultValue={kh.noiDung}
              placeholder={"Thứ 2: Chào cờ, phát động…\nThứ 4: Sinh hoạt chi đoàn…\nChủ nhật: Lao động tình nguyện…"} />
            <div>
              <label className="nhan">Thời gian góp ý đến (mặc định 23:59 Chủ nhật)</label>
              <div className="flex flex-wrap items-center gap-2">
                <input name="hanGio" className="o-nhap w-24" placeholder="17:00" inputMode="numeric" maxLength={5}
                  defaultValue={han ? han.slice(11) : ""} pattern="\d{1,2}:\d{2}" title="giờ:phút, ví dụ 17:00" />
                <span className="text-sm">ngày</span>
                <div className="w-36"><ONgay name="hanNgay" defaultValue={kh.hanGopY ? `${han!.slice(6, 10)}-${han!.slice(3, 5)}-${han!.slice(0, 2)}` : ""} /></div>
              </div>
            </div>
            <NutGui>Lưu kế hoạch</NutGui>
          </FormHanhDong>
        ) : (
          <p className="whitespace-pre-line text-sm">{kh.noiDung || "Bí thư Đoàn trường chưa nhập kế hoạch tuần này."}</p>
        )}
        {kh.nguoiSua && <p className="text-xs text-slate-500">Cập nhật bởi {kh.nguoiSua} lúc {gioVN(kh.suaLuc!)}</p>}
      </section>
      <section className="the space-y-3">
        <h2 className="font-bold">Góp ý kế hoạch ({kh.gopY.length})</h2>
        {nhanHan && <p className={`rounded-lg px-3 py-2 text-sm ${hetHan ? "bg-red-50 text-red-700" : "bg-blue-50 text-doan"}`}>⏰ Thời gian góp ý đến: <b>{nhanHan}</b>{hetHan ? " (đã hết hạn)" : ""}</p>}
        {kh.gopY.map((g) => (
          <div key={g.id} className="rounded-lg bg-slate-50 p-2 text-sm">
            <div><b>{g.nguoiGui}</b> <span className="text-xs text-slate-500">{gioVN(g.guiLuc)}</span></div>
            <p className="whitespace-pre-line">{g.noiDung}</p>
          </div>
        ))}
        {!hetHan && <FormHanhDong action={hdGopYKeHoach} xoaSauKhiXong className="space-y-3">
          <input type="hidden" name="tuanId" value={kh.tuan.id} />
          <textarea name="noiDung" rows={3} className="o-nhap" required maxLength={2000} placeholder="Góp ý gửi đồng chí Bí thư Đoàn trường về kế hoạch tuần" />
          <NutGui className="nut-phu">Gửi góp ý</NutGui>
        </FormHanhDong>}
      </section>
    </div>
  );
}
