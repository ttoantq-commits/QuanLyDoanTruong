"use client";
// Quay lại ứng dụng (đổi từ app/tab khác, mở lại điện thoại) thì tự tải lại số liệu mới nhất.
// Dùng router.refresh(): lấy lại dữ liệu từ máy chủ, giữ nguyên nội dung đang gõ dở trong ô nhập.
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function TaiLaiKhiQuayLai() {
  const router = useRouter();
  useEffect(() => {
    let anLuc = 0;
    const doi = () => {
      if (document.visibilityState === "hidden") { anLuc = Date.now(); return; }
      if (anLuc && Date.now() - anLuc > 2000) router.refresh();
    };
    const hien = (e: PageTransitionEvent) => { if (e.persisted) router.refresh(); }; // trang lấy từ bộ nhớ đệm khi bấm Quay lại
    document.addEventListener("visibilitychange", doi);
    window.addEventListener("pageshow", hien);
    return () => { document.removeEventListener("visibilitychange", doi); window.removeEventListener("pageshow", hien); };
  }, [router]);
  return null;
}
