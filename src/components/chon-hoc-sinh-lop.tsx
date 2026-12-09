"use client";

import { useEffect, useRef, useState } from "react";
import { goiYTenDangNhap } from "@/lib/dinh-dang";

type Lop = { id: string; ten: string };
type HocSinh = { lopId: string; hoTen: string };

/** Chọn lớp rồi chọn học sinh trong danh sách lớp đó. Lớp chưa có danh sách thì cho gõ tên. */
type TaiKhoan = { ds: { id: string; hoTen: string; tenDangNhap: string }[]; tienTo: string; matKhauMacDinh: string };

export function ChonHocSinhLop({ lop, hocSinh, lopCoDinh, tenMacDinh, taiKhoan }: {
  lop: Lop[]; hocSinh: HocSinh[]; lopCoDinh?: string; tenMacDinh?: string; taiKhoan?: TaiKhoan;
}) {
  const [lopId, datLop] = useState(lopCoDinh ?? "");
  const [goTay, datGoTay] = useState(false);
  const [ten, datTen] = useState(tenMacDinh ?? "");
  const [tk, datTk] = useState(taiKhoan ? "__moi__" : "");
  const goc = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = goc.current?.closest("form");
    if (!f || lopCoDinh) return;
    const khiXoa = () => { datLop(""); datGoTay(false); datTen(""); datTk(taiKhoan ? "__moi__" : ""); };
    f.addEventListener("reset", khiXoa);
    return () => f.removeEventListener("reset", khiXoa);
  }, [lopCoDinh, taiKhoan]);

  const ds = hocSinh.filter((h) => h.lopId === lopId);
  const coTenCu = !!tenMacDinh && !ds.some((h) => h.hoTen === tenMacDinh);
  const nhapTay = goTay || (lopId !== "" && ds.length === 0);

  return (
    <div ref={goc} className={lopCoDinh ? "contents" : "space-y-3"}>
      {!lopCoDinh && (
        <div>
          <label className="nhan">Lớp</label>
          <select name="lopId" className="o-nhap" required value={lopId} onChange={(e) => { datLop(e.target.value); datGoTay(false); datTen(""); }}>
            <option value="" disabled>—</option>
            {lop.map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
          </select>
        </div>
      )}
      <div>
        {!lopCoDinh && <label className="nhan">Học sinh</label>}
        {nhapTay ? (
          <input name="hoTen" className="o-nhap" required maxLength={100} defaultValue={tenMacDinh} onChange={(e) => datTen(e.target.value)}
            placeholder={ds.length === 0 && lopId ? "Lớp chưa có danh sách, gõ họ tên" : "Họ tên học sinh"} />
        ) : (
          <select key={lopId} name="hoTen" className="o-nhap" required defaultValue={tenMacDinh ?? ""} disabled={!lopId} onChange={(e) => datTen(e.target.value)}>
            <option value="" disabled>{lopId ? "— Chọn học sinh —" : "— Chọn lớp trước —"}</option>
            {coTenCu && <option value={tenMacDinh}>{tenMacDinh}</option>}
            {ds.map((h, i) => <option key={i} value={h.hoTen}>{h.hoTen}</option>)}
          </select>
        )}
        {lopId && ds.length > 0 && (
          <button type="button" className="mt-1 text-xs text-doan" onClick={() => datGoTay(!goTay)}>
            {goTay ? "Chọn từ danh sách lớp" : "Không có trong danh sách? Gõ tên"}
          </button>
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
