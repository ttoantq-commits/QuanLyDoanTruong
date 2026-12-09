"use client";
import { useActionState, useState } from "react";
import { hanhDongDangNhap } from "@/app/actions/xac-thuc";
import { guiKhongXoa } from "@/components/dung-form";


export function FormDangNhap() {
  const [kq, guiDi, dangGui] = useActionState(hanhDongDangNhap, null);
  const [ten, setTen] = useState("");
  return (
    <form onSubmit={guiKhongXoa(guiDi)} className="space-y-4">
      <div>
        <label className="nhan" htmlFor="tenDangNhap">Tên đăng nhập hoặc email</label>
        <input type="hidden" name="maTruong" value="" />
        <input id="tenDangNhap" name="tenDangNhap" className="o-nhap" required autoCapitalize="none" autoComplete="username"
          value={ten} onChange={(e) => setTen(e.target.value)} />
        <p className="mt-1 text-xs text-slate-500">Tài khoản do trường cấp có dạng <b>mãtrường.tên</b>, ví dụ c3mq.nguyenvanan. Người đăng ký trường có thể dùng email.</p>
      </div>
      <div>
        <label className="nhan" htmlFor="matKhau">Mật khẩu</label>
        <input id="matKhau" name="matKhau" type="password" className="o-nhap" required autoComplete="current-password" />
      </div>
      {kq?.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{kq.loi}</p>}
      <button className="nut-chinh w-full py-3 text-base" disabled={dangGui}>{dangGui ? "Đang đăng nhập…" : "Đăng nhập"}</button>
    </form>
  );
}
