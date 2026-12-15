"use client";
// Ô nhập ngày luôn hiển thị dd/mm/yyyy (không phụ thuộc ngôn ngữ trình duyệt).
// Gửi lên máy chủ giá trị YYYY-MM-DD qua ô ẩn cùng tên.
import { useRef, useState } from "react";
import { Icon } from "@/components/bieu-tuong";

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
  const lich = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <input className={`${className} pr-8`} inputMode="numeric" placeholder="dd/mm/yyyy" value={gt} required={required}
        pattern="\d{1,2}/\d{1,2}/\d{4}" title="Nhập ngày dạng dd/mm/yyyy" onChange={(e) => doi(e.target.value)}
        aria-invalid={gt !== "" && !iso} />
      {/* Chọn ngày bằng lịch: ô ngày gốc của trình duyệt (ẩn) bật lên khi bấm nút lịch */}
      <input ref={lich} type="date" tabIndex={-1} aria-hidden className="pointer-events-none absolute bottom-0 right-0 h-full w-8 opacity-0"
        value={iso} onChange={(e) => setGt(sangVN(e.target.value))} />
      <button type="button" aria-label="Chọn ngày trên lịch" title="Chọn ngày"
        className="absolute inset-y-0 right-0 w-8 text-slate-500 hover:text-doan"
        onClick={() => { const o = lich.current; if (!o) return; try { o.showPicker(); } catch { o.focus(); o.click(); } }}><Icon ten="lich" className="mx-auto h-5 w-5" /></button>
      <input type="hidden" name={name} value={iso || (gt ? "sai" : "")} />
    </div>
  );
}

const GIO_GOI_Y = [...Array.from({ length: 33 }, (_, i) => { const m = 360 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${m % 60 ? "30" : "00"}`; }), "23:59"];

/** Ô nhập giờ hh:mm: gõ tay, chọn trong danh sách gợi ý, hoặc bấm nút đồng hồ để chọn bằng đồng hồ. */
export function OGio({ name, defaultValue, className = "o-nhap" }: { name: string; defaultValue?: string; className?: string }) {
  const [gt, setGt] = useState(defaultValue ?? "");
  const dongHo = useRef<HTMLInputElement>(null);
  const doi = (v: string) => {
    let s = v.replace(/[^\d:]/g, "");
    if (/^\d{3,4}$/.test(s)) s = s.slice(0, s.length - 2) + ":" + s.slice(-2); // 1700 -> 17:00
    setGt(s.slice(0, 5));
  };
  const chuan = /^\d{1,2}:\d{2}$/.test(gt) ? gt.padStart(5, "0") : "";
  return (
    <div className="relative">
      <input name={name} className={`${className} pr-8`} inputMode="numeric" placeholder="hh:mm" value={gt} list={`${name}-goi-y`}
        pattern="\d{1,2}:\d{2}" title="giờ:phút, ví dụ 17:00" onChange={(e) => doi(e.target.value)} />
      <datalist id={`${name}-goi-y`}>{GIO_GOI_Y.map((g) => <option key={g} value={g} />)}</datalist>
      <input ref={dongHo} type="time" tabIndex={-1} aria-hidden className="pointer-events-none absolute bottom-0 right-0 h-full w-8 opacity-0"
        value={chuan} onChange={(e) => setGt(e.target.value)} />
      <button type="button" aria-label="Chọn giờ" title="Chọn giờ" className="absolute inset-y-0 right-0 w-8 text-slate-500 hover:text-doan"
        onClick={() => { const o = dongHo.current; if (!o) return; try { o.showPicker(); } catch { o.focus(); o.click(); } }}><Icon ten="dong-ho" className="mx-auto h-5 w-5" /></button>
    </div>
  );
}
