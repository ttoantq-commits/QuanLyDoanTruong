import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachTuanNhap, tuanMacDinh } from "@/lib/services/cham-diem";
import { bangTongKet } from "@/lib/services/diem-tong-ket";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonTuan } from "@/components/chon-tuan";
import { ChonCheDoNhap } from "@/components/chon-che-do-nhap";
import { hdLuuTongKet, hdNhapExcelTongKet } from "@/app/actions/cham-diem";
import { diemVN } from "@/lib/dinh-dang";
import { Icon } from "@/components/bieu-tuong";

export const metadata: Metadata = { title: "Nhập điểm tuần" };

export default async function TrangTongKet({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG")) return <p className="the text-sm">Chỉ Phụ trách thi đua, Đoàn trường, Quản trị trường nhập được điểm tổng kết.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const ds = await danhSachTuanNhap(p);
  if (!ds.length) return <p className="the text-sm">Chưa có tuần nào.</p>;
  const { tuan } = await searchParams;
  const chon = ds.find((t) => t.id === tuan) ?? tuanMacDinh(ds)!;
  const b = await bangTongKet(p, chon.id);
  const coDiem = b.dong.filter((d) => d.tinhTrang === "CO_DIEM").length;
  return (
    <div className="space-y-4">
      <section className="the space-y-2">
        <h1 className="text-lg font-bold">Nhập điểm tuần</h1>
        <div className="flex flex-wrap gap-3">
          <ChonCheDoNhap cheDo="TONG_KET" tuanId={chon.id} />
          <div className="min-w-0 flex-1"><span className="nhan">Tuần</span><ChonTuan ds={ds} chon={chon.id} /></div>
        </div>
        <p className="text-sm text-slate-600">
          Dùng cho các tuần đã tổng kết trên giấy: nhập thẳng điểm tuần của từng lớp, cờ đỏ không phải ghi nhận lại.
          Điểm nhập ở đây được đánh dấu <b>nhập trực tiếp</b>, thay cho điểm tính từ ghi nhận, và dùng cho xếp hạng, báo cáo như điểm bình thường.
        </p>
      </section>

      <section className="the space-y-3">
        <h2 className="font-bold">Điểm tổng kết {b.tuan.ten}</h2>
        <p className="text-sm text-slate-600">
          Đã có điểm {coDiem}/{b.dong.length} lớp. Ô để trống: giữ nguyên điểm đang có.
          {b.tuan.daChot && <span className="huy-hieu ml-2 bg-slate-800 text-white">Đã chốt</span>}
        </p>
        {b.tuan.daChot ? (
          <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm"><Icon ten="khoa" /> Tuần đã chốt nên không sửa được điểm. Muốn sửa, hãy đề nghị mở chốt ở chế độ <b>Chi tiết</b>.</p>
        ) : (
        <FormHanhDong key={b.tuan.id} action={hdLuuTongKet} className="space-y-3">
          <input type="hidden" name="tuanId" value={b.tuan.id} />
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 lg:grid lg:grid-cols-3 lg:divide-y-0">
            {b.dong.map((d) => (
              <li key={d.lopId} className="flex items-center gap-3 px-3 py-2 lg:border-b lg:border-r lg:border-slate-100">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{d.tenLop}</p>
                  <p className="truncate text-xs text-slate-500">
                    {d.tinhTrang === "CO_DIEM" ? <>Hiện có <b className="text-slate-800">{diemVN(d.diem)}</b> {d.nhapTrucTiep ? "· nhập trực tiếp" : "· từ ghi nhận cờ đỏ"}{d.nguoiNhap ? ` · ${d.nguoiNhap}` : ""}</>
                      : d.tinhTrang === "KHONG_CHAM" ? "Không chấm" : "Chưa có điểm"}
                  </p>
                </div>
                <input name={`d_${d.lopId}`} inputMode="decimal" className="o-nhap w-24 shrink-0 py-1.5 text-right" placeholder="—" autoComplete="off"
                  defaultValue={d.nhapTrucTiep && d.diem ? diemVN(d.diem) : ""} aria-label={`Điểm tổng kết lớp ${d.tenLop}`} />
              </li>
            ))}
          </ul>
          <NutGui>Lưu điểm {b.tuan.ten.toLowerCase()}</NutGui>
        </FormHanhDong>
        )}
      </section>

      <details className="the">
        <summary className="cursor-pointer font-bold text-doan">＋ Nhập nhiều tuần từ Excel</summary>
        <div className="mt-3 space-y-3">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>Tải file mẫu: mỗi hàng là một lớp, mỗi cột là một tuần đã qua (điểm đang có được điền sẵn).</li>
          <li>Điền điểm tổng kết vào các ô; ô để trống thì giữ nguyên.</li>
          <li>Tải file lên. Nếu file có lỗi (sai tên lớp, điểm không hợp lệ) thì chưa nhập gì và báo rõ lỗi ở hàng nào.</li>
        </ol>
        <a href="/api/mau-tong-ket" className="nut-phu nut-nho"><Icon ten="tai-xuong" /> Tải file mẫu</a>
        <FormHanhDong action={hdNhapExcelTongKet} xoaSauKhiXong className="space-y-3">
          <input type="file" name="file" required accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-doan" />
          <p className="text-xs text-slate-500">Tuần đã chốt không nhận điểm từ file (cần mở chốt trước).</p>
          <NutGui>Tải lên và nhập</NutGui>
        </FormHanhDong>
        </div>
      </details>
    </div>
  );
}
