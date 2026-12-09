"use client";
import { useActionState } from "react";
import { hanhDongDangNhapEmail } from "@/app/actions/dang-ky";
import { guiKhongXoa } from "@/components/dung-form";

export function FormDangNhapEmail() {
  const [kq, guiDi, dangGui] = useActionState(hanhDongDangNhapEmail, null);
  return (
    <form onSubmit={guiKhongXoa(guiDi)} className="space-y-3">
      <div><label className="nhan" htmlFor="email">Email đã đăng ký</label><input id="email" name="email" type="email" className="o-nhap" required autoComplete="email" /></div>
      <div><label className="nhan" htmlFor="matKhauEmail">Mật khẩu</label><input id="matKhauEmail" name="matKhau" type="password" className="o-nhap" required autoComplete="current-password" /></div>
      {kq?.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{kq.loi}</p>}
      <button className="nut-chinh w-full py-3 text-base" disabled={dangGui}>{dangGui ? "Đang đăng nhập…" : "Đăng nhập bằng email"}</button>
    </form>
  );
}
