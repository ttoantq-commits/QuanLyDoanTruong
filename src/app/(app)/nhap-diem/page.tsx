import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { bangNhapDiem, danhSachTuanNhap, tuanMacDinh } from "@/lib/services/cham-diem";
import { FormNhapDiem } from "@/components/form-nhap-diem";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonTuan } from "@/components/chon-tuan";
import { hdXoaDiem } from "@/app/actions/cham-diem";
import { diemVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Nhập điểm tuần" };

export default async function TrangNhapDiem({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "CO_DO", "QUAN_TRI_TRUONG", "BGH")) return <p className="the text-sm">Bạn không có quyền xem điểm tuần.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const ds = await danhSachTuanNhap(p);
  if (ds.length === 0) return <p className="the text-sm">Chưa có tuần nào. Phụ trách thi đua tạo tuần ở <Link className="text-doan" href="/cau-hinh/tuan">Cấu hình → Tuần</Link>.</p>;
  const { tuan } = await searchParams;
  const chon = ds.find((t) => t.id === tuan) ?? tuanMacDinh(ds)!;
  const b = await bangNhapDiem(p, chon.id);
  const daNhap = b.dong.filter((d) => d.diem).length;
  return (
    <div className="space-y-3">
      <div className="the space-y-2">
        <h1 className="text-lg font-bold">Nhập điểm tuần</h1>
        <ChonTuan ds={ds} chon={chon.id} />
        <p className="text-sm text-slate-600">
          Đã nhập {daNhap}/{b.dong.length} lớp · {b.cheDoCham === "THEO_TIEU_CHI" ? "chấm theo tiêu chí" : "nhập tổng điểm"}
          {(b.nguong.toiThieu || b.nguong.toiDa) && <> · ngưỡng {b.nguong.toiThieu ? diemVN(b.nguong.toiThieu) : "…"}–{b.nguong.toiDa ? diemVN(b.nguong.toiDa) : "…"}</>}
          {b.tuan.trangThai === "DA_CHOT" && <span className="huy-hieu ml-2 bg-slate-800 text-white">Đã chốt</span>}
        </p>
        {b.dong.length === 0 && (
          <p className="text-sm text-amber-700">
            {coVaiTro(p, "CO_DO") && !b.nhapMoiLop ? "Tuần này bạn chưa được phân công chấm lớp nào." : "Chưa có lớp. "}
            {b.nhapMoiLop && <Link className="text-doan" href={`/phan-cong?tuan=${chon.id}`}>Xem phân công</Link>}
          </p>
        )}
      </div>
      <ul className="space-y-2">
        {b.dong.map((d) => (
          <li key={d.lopId} className="the p-0">
            <details>
              <summary className="flex cursor-pointer items-center gap-2 px-4 py-3">
                <span className="w-16 font-bold">{d.tenLop}</span>
                <span className="flex-1 text-xs text-slate-500">{d.lopCham.length ? `Lớp chấm: ${d.lopCham.join(", ")}` : "Chưa phân công"}</span>
                {!d.diem ? <span className="huy-hieu bg-slate-100 text-slate-500">Chưa nhập</span>
                  : d.diem.tinhTrang === "KHONG_CHAM" ? <span className="huy-hieu bg-amber-100 text-amber-800">Không chấm</span>
                  : <span className={`huy-hieu text-sm ${d.diem.ngoaiNguong ? "bg-amber-100 text-amber-900" : "bg-green-100 text-green-800"}`}>{diemVN(d.diem.diem!)}</span>}
              </summary>
              <div className="space-y-2 border-t border-slate-100 px-4 py-3">
                {d.diem && (
                  <p className="text-xs text-slate-500">
                    Nhập bởi {d.diem.nguoiNhap} lúc {new Date(d.diem.nhapLuc).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                    {d.diem.ngoaiNguong && " · đã xác nhận ngoài ngưỡng"}
                    {d.diem.lyDo && <> · Lý do: {d.diem.lyDo}</>}
                  </p>
                )}
                {d.duocNhap ? (
                  <>
                    <FormNhapDiem tuanId={chon.id} dong={d} cheDoCham={b.cheDoCham} tieuChi={b.tieuChi} diemGoc={b.diemGoc} />
                    {d.diem && (
                      <FormHanhDong action={hdXoaDiem} xacNhan={`Xóa điểm của lớp ${d.tenLop}? Lớp sẽ trở về "chưa nhập".`}>
                        <input type="hidden" name="tuanId" value={chon.id} /><input type="hidden" name="lopId" value={d.lopId} />
                        <NutGui className="nut-nguy nut-nho">Xóa điểm</NutGui>
                      </FormHanhDong>
                    )}
                  </>
                ) : d.diem ? (
                  <div className="text-sm">
                    {d.diem.chiTiet.map((x) => <div key={x.tieuChiId}>{x.soLan} × {x.ten} ({diemVN(x.diem)})</div>)}
                    {d.diem.uuDiem && <div><b>Ưu điểm:</b> {d.diem.uuDiem}</div>}
                    {d.diem.hanChe && <div><b>Hạn chế:</b> {d.diem.hanChe}</div>}
                  </div>
                ) : <p className="text-sm text-slate-400">Chưa có điểm.</p>}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
