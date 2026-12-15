"use client";
// Biểu mẫu gọi hành động máy chủ, hiện lỗi / thông báo / mật khẩu tạm ngay dưới biểu mẫu.
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { KetQua } from "@/lib/ket-qua";
import { guiKhongXoa } from "@/components/dung-form";

type Props = {
  action: (prev: KetQua, f: FormData) => Promise<KetQua>;
  children: ReactNode;
  className?: string;
  xacNhan?: string;        // hỏi lại trước khi gửi
  xoaSauKhiXong?: boolean; // xóa nội dung ô nhập khi thành công
  tuLuu?: boolean;         // không có nút Lưu: đổi ô nào (rời ô / chọn) là tự gửi; báo "Đã lưu" nhỏ rồi tự ẩn
};

export function FormHanhDong({ action, children, className, xacNhan, xoaSauKhiXong, tuLuu }: Props) {
  const [kq, guiDi, dangGui] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const [anBao, datAnBao] = useState<number | null>(null);
  useEffect(() => {
    if (kq && !kq.loi && xoaSauKhiXong) ref.current?.reset();
  }, [kq, xoaSauKhiXong]);
  useEffect(() => {
    // Sự kiện "change" gốc: ô chữ chỉ báo khi rời ô, ô chọn / ô tích báo ngay.
    const f = ref.current;
    if (!tuLuu || !f) return;
    const doi = (e: Event) => {
      if ((e.target as HTMLElement).dataset?.tuLuu) return; // ChonTuLuu tự gửi
      // Đợi React cập nhật các ô ẩn (vd ngày chọn trên lịch) rồi mới gửi.
      setTimeout(() => { if (f.checkValidity()) f.requestSubmit(); else f.reportValidity(); }, 0);
    };
    f.addEventListener("change", doi);
    return () => f.removeEventListener("change", doi);
  }, [tuLuu]);
  useEffect(() => {
    if (!tuLuu || !kq?.thongBao || kq.loi) return;
    const t = setTimeout(() => datAnBao(kq.lan ?? 0), 2500);
    return () => clearTimeout(t);
  }, [kq, tuLuu]);
  const hienBao = kq?.thongBao && !kq.loi && !(tuLuu && anBao === (kq.lan ?? 0));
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
      {hienBao && (tuLuu
        ? <p className="mt-1 text-xs text-green-700" role="status">✓ Đã lưu</p>
        : <p className="mt-2 w-full rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{kq.thongBao}</p>)}
      {kq?.matKhauTam && (
        <div className="mt-2 w-full rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm">
          Mật khẩu tạm: <code className="select-all rounded bg-white px-2 py-0.5 font-mono text-base font-bold">{kq.matKhauTam}</code>
          <div className="mt-1 text-amber-800">Chỉ hiện một lần. Hãy ghi lại và gửi cho người dùng; họ phải đổi mật khẩu khi đăng nhập lần đầu.</div>
        </div>
      )}
    </form>
  );
}
