"use client";
import { useActionState, useEffect, useState } from "react";
import { hanhDongDangNhap } from "@/app/actions/xac-thuc";
import { guiKhongXoa } from "@/components/dung-form";

const KHOA_NHO = "qldt_ma_truong";

export function FormDangNhap() {
  const [kq, guiDi, dangGui] = useActionState(hanhDongDangNhap, null);
  const [maTruong, setMaTruong] = useState("");
  const [ten, setTen] = useState("");
  const laEmail = ten.includes("@");
  useEffect(() => {
    // Nhớ mã trường lần trước để đỡ gõ lại (chỉ lưu trên máy này)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMaTruong(localStorage.getItem(KHOA_NHO) ?? "");
  }, []);
  return (
    <form onSubmit={guiKhongXoa(guiDi, () => (laEmail || localStorage.setItem(KHOA_NHO, maTruong.trim()), true))} className="space-y-4">
      <div>
        <label className="nhan" htmlFor="tenDangNhap">Tên đăng nhập hoặc email</label>
        <input id="tenDangNhap" name="tenDangNhap" className="o-nhap" required autoCapitalize="none" autoComplete="username"
          value={ten} onChange={(e) => setTen(e.target.value)} />
        <p className="mt-1 text-xs text-slate-500">Người đăng ký trường dùng email; tài khoản do trường cấp dùng mã trường + tên đăng nhập.</p>
      </div>
      {!laEmail && (
        <div>
          <label className="nhan" htmlFor="maTruong">Mã trường</label>
          <input id="maTruong" name="maTruong" className="o-nhap uppercase" required autoCapitalize="characters"
            autoComplete="organization" value={maTruong} onChange={(e) => setMaTruong(e.target.value)} />
        </div>
      )}
      <div>
        <label className="nhan" htmlFor="matKhau">Mật khẩu</label>
        <input id="matKhau" name="matKhau" type="password" className="o-nhap" required autoComplete="current-password" />
      </div>
      {kq?.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{kq.loi}</p>}
      <button className="nut-chinh w-full py-3 text-base" disabled={dangGui}>{dangGui ? "Đang đăng nhập…" : "Đăng nhập"}</button>
    </form>
  );
}
