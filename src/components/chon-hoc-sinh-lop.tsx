"use client";

import { useEffect, useRef, useState } from "react";
import { goiYTenDangNhap } from "@/lib/dinh-dang";
import { ChonTimKiem } from "@/components/chon-tim-kiem";

type Lop = { id: string; ten: string };
type HocSinh = { lopId: string; hoTen: string };

/** Chọn lớp rồi chọn học sinh trong danh sách lớp đó (gõ để tìm). Không nhập tên tự do. */
type TaiKhoan = { ds: { id: string; hoTen: string; tenDangNhap: string }[]; tienTo: string; matKhauMacDinh: string };

export function ChonHocSinhLop({ lop, hocSinh, lopCoDinh, tenMacDinh, taiKhoan }: {
  lop: Lop[]; hocSinh: HocSinh[]; lopCoDinh?: string; tenMacDinh?: string; taiKhoan?: TaiKhoan;
}) {
  const [lopId, datLop] = useState(lopCoDinh ?? "");
  const [ten, datTen] = useState(tenMacDinh ?? "");
  const [tk, datTk] = useState(taiKhoan ? "__moi__" : "");
  const goc = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = goc.current?.closest("form");
    if (!f || lopCoDinh) return;
    const khiXoa = () => { datLop(""); datTen(""); datTk(taiKhoan ? "__moi__" : ""); };
    f.addEventListener("reset", khiXoa);
    return () => f.removeEventListener("reset", khiXoa);
  }, [lopCoDinh, taiKhoan]);

  const ds = hocSinh.filter((h) => h.lopId === lopId);
  const coTenCu = !!tenMacDinh && !ds.some((h) => h.hoTen === tenMacDinh);

  return (
    <div ref={goc} className={lopCoDinh ? "contents" : "space-y-3"}>
      {!lopCoDinh && (
        <div>
          <label className="nhan">Lớp</label>
          <select name="lopId" className="o-nhap" required value={lopId} onChange={(e) => { datLop(e.target.value); datTen(""); }}>
            <option value="" disabled>—</option>
            {lop.map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
          </select>
        </div>
      )}
      <div>
        {!lopCoDinh && <label className="nhan">Học sinh</label>}
        {!lopId ? (
          <select className="o-nhap" disabled><option>— Chọn lớp trước —</option></select>
        ) : ds.length === 0 && !coTenCu ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Lớp chưa có danh sách học sinh. Nhập danh sách ở Cấu hình › Học sinh trước.
          </p>
        ) : (
          <ChonTimKiem key={lopId} name="hoTen" required giaTri={ten} onChon={datTen} ngang={!!lopCoDinh}
            ds={[...(coTenCu ? [{ value: tenMacDinh!, label: tenMacDinh! }] : []), ...ds.map((h) => ({ value: h.hoTen, label: h.hoTen }))]} />
        )}
      </div>
      {taiKhoan && (
        <div className="space-y-3">
          <div>
            <label className="nhan">Tài khoản đăng nhập (vai trò Cờ đỏ)</label>
            <select name="nguoiDungId" className="o-nhap" value={tk} onChange={(e) => datTk(e.target.value)}>
              <option value="__moi__">+ Tạo tài khoản mới</option>
              <option value="">— Chưa gắn tài khoản —</option>
              {taiKhoan.ds.map((t) => <option key={t.id} value={t.id}>{t.hoTen} ({t.tenDangNhap})</option>)}
            </select>
          </div>
          {tk === "__moi__" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="nhan">Tên đăng nhập</label>
                <input key={ten} name="tenDangNhap" className="o-nhap" required autoCapitalize="none" maxLength={50}
                  defaultValue={ten ? goiYTenDangNhap(taiKhoan.tienTo, ten) : ""} placeholder={`${taiKhoan.tienTo}.hotenkhongdau`} />
              </div>
              <div>
                <label className="nhan">Mật khẩu mặc định</label>
                <input name="matKhau" className="o-nhap" required minLength={6} defaultValue={taiKhoan.matKhauMacDinh} />
              </div>
              <p className="text-xs text-slate-500 sm:col-span-2">Tên trùng sẽ tự thêm số. Học sinh phải đổi mật khẩu ở lần đăng nhập đầu.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
