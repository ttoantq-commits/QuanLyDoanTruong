import type { Metadata } from "next";
import { NutXoa } from "@/components/nut-xoa";
import { hdXoaNamHoc } from "@/app/actions/cau-hinh";
import { ONgay } from "@/components/o-ngay";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { danhSachNamHoc, hocKyMacDinh, type HocKy } from "@/lib/services/nam-hoc";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdDatNamHienTai, hdSuaNamHoc, hdTaoNamHoc } from "@/app/actions/cau-hinh";
import { ngayVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Năm học" };
const CACH_CHAM = { NHAP_TONG: "Nhập tổng điểm", THEO_TIEU_CHI: "Chấm theo tiêu chí" };

function OHocKy({ hk }: { hk?: HocKy | null }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:col-span-full sm:grid-cols-4">
      <div><label className="nhan">Học kỳ 1 từ ngày</label><ONgay name="hk1Tu" defaultValue={hk?.hk1Tu} /></div>
      <div><label className="nhan">HK1 đến ngày</label><ONgay name="hk1Den" defaultValue={hk?.hk1Den} /></div>
      <div><label className="nhan">Học kỳ 2 từ ngày</label><ONgay name="hk2Tu" defaultValue={hk?.hk2Tu} /></div>
      <div><label className="nhan">HK2 đến ngày</label><ONgay name="hk2Den" defaultValue={hk?.hk2Den} /></div>
    </div>
  );
}

export default async function TrangNamHoc() {
  const p = await batBuocDangNhap();
  const sua = coVaiTro(p, "PHU_TRACH");
  const ds = await danhSachNamHoc(p);
  const y = new Date().getFullYear();
  const namGoiY = new Date().getMonth() >= 6 ? y : y - 1;
  return (
    <div className="space-y-4">
      {sua && (
        <details className="khoi-tao the">
          <summary className="cursor-pointer font-bold text-doan">＋ Tạo năm học</summary>
          <div className="mt-3 space-y-2">
          <FormHanhDong action={hdTaoNamHoc} className="grid gap-3 sm:grid-cols-2">
            <div><label className="nhan">Tên năm học</label><input name="ten" className="o-nhap" required defaultValue={`${namGoiY}-${namGoiY + 1}`} pattern="\d{4}-\d{4}" /></div>
            <div>
              <label className="nhan">Cách chấm</label>
              <select name="cheDoCham" className="o-nhap" defaultValue="NHAP_TONG">
                <option value="NHAP_TONG">Nhập tổng điểm</option><option value="THEO_TIEU_CHI">Chấm theo tiêu chí</option>
              </select>
            </div>
            <div><label className="nhan">Từ ngày</label><ONgay name="tuNgay" required defaultValue={`${namGoiY}-09-05`} /></div>
            <div><label className="nhan">Đến ngày</label><ONgay name="denNgay" required defaultValue={`${namGoiY + 1}-05-31`} /></div>
            <OHocKy hk={hocKyMacDinh(`${namGoiY}-09-05`, `${namGoiY + 1}-05-31`)} />
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="hienTai" value="1" defaultChecked={ds.length === 0} /> Đặt làm năm học hiện tại</label>
            <div className="sm:text-right"><NutGui>Tạo năm học</NutGui></div>
          </FormHanhDong>
          </div>
        </details>
      )}
      <section className="space-y-3">
        {ds.map((n) => (
          <div key={n.id} className="the">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-bold">{n.ten}</span>
                {n.hienTai && <span className="huy-hieu ml-2 bg-green-100 text-green-800">Năm hiện tại</span>}
                <div className="text-sm text-slate-500">{ngayVN(n.tuNgay)} – {ngayVN(n.denNgay)} · {CACH_CHAM[n.cheDoCham]}</div>
                {n.hocKy && (
                  <div className="text-sm text-slate-500">
                    HK1: {ngayVN(n.hocKy.hk1Tu)} – {ngayVN(n.hocKy.hk1Den)} · HK2: {ngayVN(n.hocKy.hk2Tu)} – {ngayVN(n.hocKy.hk2Den)}
                  </div>
                )}
              </div>
              {sua && !n.hienTai && (
                <FormHanhDong action={hdDatNamHienTai}><input type="hidden" name="id" value={n.id} /><NutGui className="nut-phu nut-nho">Đặt làm năm hiện tại</NutGui></FormHanhDong>
              )}
            </div>
            {sua && (
              <details name="sua" className="mt-2">
                <summary className="sua cursor-pointer text-sm text-doan">Sửa</summary>
                <FormHanhDong action={hdSuaNamHoc} className="mt-2 grid gap-3 sm:grid-cols-4 sm:items-end">
                  <input type="hidden" name="id" value={n.id} />
                  <div><label className="nhan">Từ ngày</label><ONgay name="tuNgay" defaultValue={n.tuNgay} required /></div>
                  <div><label className="nhan">Đến ngày</label><ONgay name="denNgay" defaultValue={n.denNgay} required /></div>
                  <div>
                    <label className="nhan">Cách chấm</label>
                    <select name="cheDoCham" className="o-nhap" defaultValue={n.cheDoCham}>
                      <option value="NHAP_TONG">Nhập tổng điểm</option><option value="THEO_TIEU_CHI">Chấm theo tiêu chí</option>
                    </select>
                  </div>
                  <OHocKy hk={n.hocKy ?? hocKyMacDinh(n.tuNgay, n.denNgay)} />
                  <NutGui className="nut-phu">Lưu</NutGui>
                </FormHanhDong>
                {!n.hienTai && <NutXoa action={hdXoaNamHoc} id={n.id} hoi={`Xóa năm học ${n.ten}? Chỉ xóa được khi chưa có lớp, điểm.`} className="mt-2 block" />}
                <p className="mt-1 text-xs text-slate-500">Cách chấm bị khóa khi năm học đã có điểm. Để trống cả 4 ô học kỳ thì tự chia: HK1 = 18 tuần đầu.</p>
              </details>
            )}
          </div>
        ))}
        {ds.length === 0 && <p className="the text-sm text-slate-500">Chưa có năm học.</p>}
      </section>
    </div>
  );
}
