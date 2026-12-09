"use client";
import { guiKhongXoa } from "@/components/dung-form";
import { useActionState } from "react";
import type { KetQua } from "@/lib/ket-qua";

export function FormDoiMatKhau({ action }: { action: (p: KetQua, f: FormData) => Promise<KetQua> }) {
  const [kq, guiDi, dangGui] = useActionState(action, null);
  return (
    <form onSubmit={guiKhongXoa(guiDi)} className="space-y-4">
      <div>
        <label className="nhan" htmlFor="matKhauCu">Mật khẩu hiện tại (hoặc mật khẩu tạm)</label>
        <input id="matKhauCu" name="matKhauCu" type="password" className="o-nhap" required autoComplete="current-password" />
      </div>
      <div>
        <label className="nhan" htmlFor="matKhauMoi">Mật khẩu mới (ít nhất 8 ký tự)</label>
        <input id="matKhauMoi" name="matKhauMoi" type="password" className="o-nhap" required minLength={8} autoComplete="new-password" />
      </div>
      <div>
        <label className="nhan" htmlFor="nhapLai">Nhập lại mật khẩu mới</label>
        <input id="nhapLai" name="nhapLai" type="password" className="o-nhap" required minLength={8} autoComplete="new-password" />
      </div>
      {kq?.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{kq.loi}</p>}
      <button className="nut-chinh w-full py-3" disabled={dangGui}>{dangGui ? "Đang lưu…" : "Đổi mật khẩu"}</button>
    </form>
  );
}
