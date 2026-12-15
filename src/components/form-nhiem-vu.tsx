"use client";
// Giao nhiệm vụ cho một học sinh / giáo viên: hệ thống tự tạo tài khoản mặc định (nếu chưa có) và cấp quyền tương ứng.
import { useEffect, useRef, useState } from "react";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ONgay } from "@/components/o-ngay";
import { ChonNguoi, type LoaiChon, type NguoiDeChon } from "@/components/chon-nguoi";
import { hdGiaoNhiemVu } from "@/app/actions/giao-vien";

type NV = { ma: string; nhan: string; chiHs: boolean; chiGv: boolean };

export function FormNhiemVu({ nhiemVu, giaoVien, hocSinh, lop, matKhauMacDinh }: {
  nhiemVu: NV[]; giaoVien: NguoiDeChon[]; hocSinh: NguoiDeChon[]; lop: { id: string; ten: string }[]; matKhauMacDinh: string;
}) {
  const [loai, datLoai] = useState<LoaiChon>("HS");
  const [nguoi, datNguoi] = useState<NguoiDeChon | null>(null);
  const [nv, datNv] = useState("");
  const [lamMoi, datLamMoi] = useState(0);
  const goc = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = goc.current?.closest("form");
    if (!f) return;
    const xoa = () => { datNguoi(null); datNv(""); datLamMoi((x) => x + 1); };
    f.addEventListener("reset", xoa);
    return () => f.removeEventListener("reset", xoa);
  }, []);
  const ds = nhiemVu.filter((x) => (loai === "HS" ? !x.chiGv : !x.chiHs));
  return (
    <FormHanhDong action={hdGiaoNhiemVu} xoaSauKhiXong className="space-y-3">
      <div ref={goc} className="space-y-3">
        <ChonNguoi key={lamMoi} giaoVien={giaoVien} hocSinh={hocSinh} lop={lop}
          onDoi={(l, n) => { datLoai(l); datNguoi(n); datNv(""); }} />
        {nguoi && (
          <p className="text-xs text-slate-500">
            {nguoi.tenDangNhap ? <>Tài khoản: <b>{nguoi.tenDangNhap}</b></> : <>Chưa có tài khoản: hệ thống sẽ tự tạo, mật khẩu mặc định <b>{matKhauMacDinh}</b>.</>}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_10rem_10rem_minmax(0,1fr)]">
          <div className={nv === "KHAC" ? "lg:col-span-4 lg:grid lg:grid-cols-2 lg:gap-3" : "contents"}>
          <div>
            <label className="nhan">Nhiệm vụ</label>
            <select name="nhiemVu" className="o-nhap" required value={nv} onChange={(e) => datNv(e.target.value)}>
              <option value="" disabled>— Chọn nhiệm vụ —</option>
              {ds.map((x) => <option key={x.ma} value={x.ma}>{x.nhan}</option>)}
            </select>
          </div>
          {nv === "KHAC" && (
            <div>
              <label className="nhan">Tên nhiệm vụ</label>
              <input name="tenKhac" className="o-nhap" required maxLength={200} placeholder="VD: Phụ trách phát thanh măng non" />
            </div>
          )}
          </div>
          <div>
            <label className="nhan">Từ ngày</label>
            <ONgay key={`tu${lamMoi}`} name="tuNgay" />
          </div>
          <div>
            <label className="nhan">Đến ngày</label>
            <ONgay key={`den${lamMoi}`} name="denNgay" />
          </div>
        <div>
          <label className="nhan">Ghi chú</label>
          <input name="ghiChu" className="o-nhap" maxLength={500} />
        </div>
        </div>
        <NutGui>Giao nhiệm vụ</NutGui>
        <p className="text-xs text-slate-500">Để trống ngày = cả năm học. Hết “Đến ngày” thì quyền đi kèm nhiệm vụ tự hết, tài khoản vẫn giữ.</p>
      </div>
    </FormHanhDong>
  );
}
