"use client";
// Biểu mẫu gọi hành động máy chủ, hiện lỗi / thông báo / mật khẩu tạm ngay dưới biểu mẫu.
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import type { KetQua } from "@/lib/ket-qua";
import { guiKhongXoa } from "@/components/dung-form";

type Props = {
  action: (prev: KetQua, f: FormData) => Promise<KetQua>;
  children: ReactNode;
  className?: string;
  xacNhan?: string;        // hỏi lại trước khi gửi
  xoaSauKhiXong?: boolean; // xóa nội dung ô nhập khi thành công
};

export function FormHanhDong({ action, children, className, xacNhan, xoaSauKhiXong }: Props) {
  const [kq, guiDi, dangGui] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (kq && !kq.loi && xoaSauKhiXong) ref.current?.reset();
  }, [kq, xoaSauKhiXong]);
  return (
    <form
      ref={ref}
      className={className?.includes("inline") ? "inline-block align-top" : undefined}
      onSubmit={guiKhongXoa(guiDi, xacNhan ? () => window.confirm(xacNhan) : undefined)}
    >
      <fieldset disabled={dangGui} className={`m-0 min-w-0 ${/(^|\s)the(\s|$)/.test(className ?? "") ? "" : "border-0 p-0"} ${className ?? ""}`}>
        {children}
      </fieldset>
      {kq?.loi && <p role="alert" className="mt-2 w-full whitespace-pre-line rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{kq.loi}</p>}
      {kq?.thongBao && !kq.loi && <p className="mt-2 w-full rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{kq.thongBao}</p>}
      {kq?.matKhauTam && (
        <div className="mt-2 w-full rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm">
          Mật khẩu tạm: <code className="select-all rounded bg-white px-2 py-0.5 font-mono text-base font-bold">{kq.matKhauTam}</code>
          <div className="mt-1 text-amber-800">Chỉ hiện một lần. Hãy ghi lại và gửi cho người dùng; họ phải đổi mật khẩu khi đăng nhập lần đầu.</div>
        </div>
      )}
    </form>
  );
}
