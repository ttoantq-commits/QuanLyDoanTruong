// Các ô thông tin đầy đủ của một học sinh, dùng chung cho Thêm và Sửa.
import { ONgay } from "@/components/o-ngay";
import type { HocSinh } from "@/lib/services/hoc-sinh";

export function OHocSinh({ h, lop }: { h?: HocSinh; lop?: { ds: { id: string; ten: string }[]; chon: string } }) {
  const stt = <div><label className="nhan">STT</label><input name="stt" className="o-nhap" inputMode="numeric" pattern="\d{0,3}" placeholder="Tự đánh" defaultValue={h?.stt ?? ""} /></div>;
  const dv = <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="doanVien" value="1" defaultChecked={!!h?.doanVien} /> Đoàn viên</label>;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {lop && (
        <div>
          <label className="nhan">Lớp *</label>
          <select name="lopId" className="o-nhap" required defaultValue={lop.chon}>
            {lop.ds.map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
          </select>
        </div>
      )}
      <div className="sm:col-span-2"><label className="nhan">Họ và tên *</label><input name="hoTen" className="o-nhap" required maxLength={100} defaultValue={h?.hoTen} /></div>
      <div><label className="nhan">CCCD *</label><input name="cccd" className="o-nhap tabular-nums" required inputMode="numeric" pattern="\d{12}" title="12 chữ số" maxLength={12} defaultValue={h?.cccd ?? ""} /></div>
      {!lop && stt}
      <div><label className="nhan">Ngày sinh *</label><ONgay name="ngaySinh" required defaultValue={h?.ngaySinh ?? undefined} /></div>
      <div>
        <label className="nhan">Giới tính *</label>
        <select name="gioiTinh" className="o-nhap" required defaultValue={h?.gioiTinh ?? ""}>
          <option value="" disabled>Chọn</option><option>Nam</option><option>Nữ</option>
        </select>
      </div>
      <div>
        <label className="nhan">Chỗ ở</label>
        <select name="choO" className="o-nhap" defaultValue={h?.choO ?? ""}>
          <option value="">—</option><option>Ở nhà</option><option>Nội trú</option><option>Bán trú</option><option>Ở trọ</option>
          {h?.choO && !["Ở nhà", "Nội trú", "Bán trú", "Ở trọ"].includes(h.choO) && <option>{h.choO}</option>}
        </select>
      </div>
      {lop ? stt : dv}
      <div className="sm:col-span-2"><label className="nhan">Địa chỉ *</label><input name="diaChi" className="o-nhap" required maxLength={300} defaultValue={h?.diaChi ?? ""} /></div>
      <div className={lop ? "" : "sm:col-span-2"}><label className="nhan">Ghi chú</label><input name="ghiChu" className="o-nhap" maxLength={500} defaultValue={h?.ghiChu ?? ""} /></div>
      {lop && dv}
    </div>
  );
}
