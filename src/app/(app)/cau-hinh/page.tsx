import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachNamHoc } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdDatNamHienTai, hdSuaNamHoc, hdTaoNamHoc } from "@/app/actions/cau-hinh";
import { ngayVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Năm học" };
const CACH_CHAM = { NHAP_TONG: "Nhập tổng điểm", THEO_TIEU_CHI: "Chấm theo tiêu chí" };

export default async function TrangNamHoc() {
  const p = await batBuocDangNhap();
  const sua = coVaiTro(p, "PHU_TRACH");
  const ds = await danhSachNamHoc(p);
  const y = new Date().getFullYear();
  const namGoiY = new Date().getMonth() >= 6 ? y : y - 1;
  return (
    <div className="space-y-4">
      {sua && (
        <section className="the">
          <h2 className="mb-3 font-bold">Tạo năm học</h2>
          <FormHanhDong action={hdTaoNamHoc} className="grid gap-3 sm:grid-cols-2">
            <div><label className="nhan">Tên năm học</label><input name="ten" className="o-nhap" required defaultValue={`${namGoiY}-${namGoiY + 1}`} pattern="\d{4}-\d{4}" /></div>
            <div>
              <label className="nhan">Cách chấm</label>
              <select name="cheDoCham" className="o-nhap" defaultValue="NHAP_TONG">
                <option value="NHAP_TONG">Nhập tổng điểm</option><option value="THEO_TIEU_CHI">Chấm theo tiêu chí</option>
              </select>
            </div>
            <div><label className="nhan">Từ ngày</label><input type="date" name="tuNgay" className="o-nhap" required defaultValue={`${namGoiY}-09-05`} /></div>
            <div><label className="nhan">Đến ngày</label><input type="date" name="denNgay" className="o-nhap" required defaultValue={`${namGoiY + 1}-05-31`} /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="hienTai" value="1" defaultChecked={ds.length === 0} /> Đặt làm năm học hiện tại</label>
            <div className="sm:text-right"><NutGui>Tạo năm học</NutGui></div>
          </FormHanhDong>
        </section>
      )}
      <section className="space-y-2">
        {ds.map((n) => (
          <div key={n.id} className="the">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold">{n.ten}</span>
                {n.hienTai && <span className="huy-hieu ml-2 bg-green-100 text-green-800">Năm hiện tại</span>}
                <div className="text-sm text-slate-500">{ngayVN(n.tuNgay)} – {ngayVN(n.denNgay)} · {CACH_CHAM[n.cheDoCham]}</div>
              </div>
              {sua && !n.hienTai && (
                <FormHanhDong action={hdDatNamHienTai}><input type="hidden" name="id" value={n.id} /><NutGui className="nut-phu nut-nho">Đặt làm năm hiện tại</NutGui></FormHanhDong>
              )}
            </div>
            {sua && (
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-doan">Sửa</summary>
                <FormHanhDong action={hdSuaNamHoc} className="mt-2 grid gap-3 sm:grid-cols-4 sm:items-end">
                  <input type="hidden" name="id" value={n.id} />
                  <div><label className="nhan">Từ ngày</label><input type="date" name="tuNgay" className="o-nhap" defaultValue={n.tuNgay} required /></div>
                  <div><label className="nhan">Đến ngày</label><input type="date" name="denNgay" className="o-nhap" defaultValue={n.denNgay} required /></div>
                  <div>
                    <label className="nhan">Cách chấm</label>
                    <select name="cheDoCham" className="o-nhap" defaultValue={n.cheDoCham}>
                      <option value="NHAP_TONG">Nhập tổng điểm</option><option value="THEO_TIEU_CHI">Chấm theo tiêu chí</option>
                    </select>
                  </div>
                  <NutGui className="nut-phu">Lưu</NutGui>
                </FormHanhDong>
                <p className="mt-1 text-xs text-slate-500">Cách chấm bị khóa khi năm học đã có điểm.</p>
              </details>
            )}
          </div>
        ))}
        {ds.length === 0 && <p className="the text-sm text-slate-500">Chưa có năm học.</p>}
      </section>
    </div>
  );
}
