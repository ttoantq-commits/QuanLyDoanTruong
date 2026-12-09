"use client";
import { guiKhongXoa } from "@/components/dung-form";
import { useActionState } from "react";
import { hanhDongDangNhapQtht } from "@/app/actions/xac-thuc";

export function FormDangNhapQtht() {
  const [kq, guiDi, dangGui] = useActionState(hanhDongDangNhapQtht, null);
  return (
    <form onSubmit={guiKhongXoa(guiDi)} className="space-y-4">
      <div>
        <label className="nhan" htmlFor="tenDangNhap">Tên đăng nhập</label>
        <input id="tenDangNhap" name="tenDangNhap" className="o-nhap" required autoCapitalize="none" autoComplete="username" />
      </div>
      <div>
        <label className="nhan" htmlFor="matKhau">Mật khẩu</label>
        <input id="matKhau" name="matKhau" type="password" className="o-nhap" required autoComplete="current-password" />
      </div>
      {kq?.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{kq.loi}</p>}
      <button className="nut-chinh w-full py-3" disabled={dangGui}>{dangGui ? "Đang đăng nhập…" : "Đăng nhập"}</button>
    </form>
  );
}
