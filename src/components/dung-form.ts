"use client";
import { startTransition, type FormEvent } from "react";

/** Gửi biểu mẫu bằng hành động máy chủ mà KHÔNG để React tự xóa các ô đã nhập (giữ lại khi có lỗi). */
export function guiKhongXoa(guiDi: (f: FormData) => void, truocKhiGui?: () => boolean) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (truocKhiGui && !truocKhiGui()) return;
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => guiDi(fd));
  };
}
