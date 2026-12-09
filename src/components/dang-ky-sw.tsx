"use client";
import { useEffect, useState } from "react";

/** Đăng ký service worker (PWA) và hiện dải báo khi mất mạng. */
export function DangKySW() {
  const [matMang, setMatMang] = useState(false);
  useEffect(() => {
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const cn = () => setMatMang(!navigator.onLine);
    cn();
    window.addEventListener("online", cn);
    window.addEventListener("offline", cn);
    return () => {
      window.removeEventListener("online", cn);
      window.removeEventListener("offline", cn);
    };
  }, []);
  if (!matMang) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-50 bg-red-600 px-4 py-2 text-center text-sm font-semibold text-white">
      Đang mất kết nối – chưa lưu được
    </div>
  );
}
