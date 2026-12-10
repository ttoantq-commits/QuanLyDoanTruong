"use client";
import { useEffect } from "react";

// iPhone đôi khi kéo trang lệch ngang (khi bàn phím mở/đóng hoặc vuốt). Dừng vuốt / rời ô nhập thì tự đưa trang về giữa.
export function GiuGiua() {
  useEffect(() => {
    let hen: ReturnType<typeof setTimeout> | undefined;
    const veGiua = () => {
      clearTimeout(hen);
      hen = setTimeout(() => {
        if (window.scrollX !== 0) window.scrollTo({ left: 0, top: window.scrollY, behavior: "smooth" });
        const vv = window.visualViewport;
        if (vv && vv.scale <= 1.01 && vv.offsetLeft > 0) window.scrollTo({ left: 0, top: window.scrollY });
      }, 150);
    };
    window.addEventListener("scroll", veGiua, { passive: true });
    window.addEventListener("touchend", veGiua, { passive: true });
    document.addEventListener("focusout", veGiua);
    window.visualViewport?.addEventListener("resize", veGiua);
    window.visualViewport?.addEventListener("scroll", veGiua);
    return () => {
      clearTimeout(hen);
      window.removeEventListener("scroll", veGiua);
      window.removeEventListener("touchend", veGiua);
      document.removeEventListener("focusout", veGiua);
      window.visualViewport?.removeEventListener("resize", veGiua);
      window.visualViewport?.removeEventListener("scroll", veGiua);
    };
  }, []);
  return null;
}
