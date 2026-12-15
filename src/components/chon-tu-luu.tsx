"use client";
// Ô chọn tự lưu: đổi lựa chọn là gửi form ngay (không cần nút Lưu).
import type { ReactNode } from "react";

export function ChonTuLuu({ name, defaultValue, className = "o-nhap py-1.5", children, nhan }: {
  name: string; defaultValue?: string; className?: string; children: ReactNode; nhan?: string;
}) {
  return (
    <select name={name} defaultValue={defaultValue ?? ""} className={className} aria-label={nhan} data-tu-luu="1"
      onChange={(e) => e.currentTarget.form?.requestSubmit()}>
      {children}
    </select>
  );
}
