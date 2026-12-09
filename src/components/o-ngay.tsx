"use client";
// Ô nhập ngày luôn hiển thị dd/mm/yyyy (không phụ thuộc ngôn ngữ trình duyệt).
// Gửi lên máy chủ giá trị YYYY-MM-DD qua ô ẩn cùng tên.
import { useState } from "react";

const sangVN = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
function sangIso(vn: string): string {
  const m = vn.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return "";
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const d = new Date(iso + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : "";
}

export function ONgay({ name, defaultValue, required, className = "o-nhap" }: { name: string; defaultValue?: string; required?: boolean; className?: string }) {
  const [gt, setGt] = useState(sangVN(defaultValue));
  const iso = sangIso(gt);
  function doi(v: string) {
    let s = v.replace(/[^\d/]/g, "");
    // tự chèn dấu "/" khi gõ liền số: 07092026 -> 07/09/2026
    if (/^\d{3,8}$/.test(s)) s = s.slice(0, 2) + "/" + s.slice(2, 4) + (s.length > 4 ? "/" + s.slice(4) : "");
    setGt(s.slice(0, 10));
  }
  return (
    <>
      <input className={className} inputMode="numeric" placeholder="dd/mm/yyyy" value={gt} required={required}
        pattern="\d{1,2}/\d{1,2}/\d{4}" title="Nhập ngày dạng dd/mm/yyyy" onChange={(e) => doi(e.target.value)}
        aria-invalid={gt !== "" && !iso} />
      <input type="hidden" name={name} value={iso || (gt ? "sai" : "")} />
    </>
  );
}
