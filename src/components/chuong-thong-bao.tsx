"use client";
// Chuông thông báo ở thanh trên: số sự kiện mới (tin nhắn, góp ý, cờ đỏ chấm xong, báo cáo được gửi…), tự cập nhật 30 giây/lần.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type TB = { khoa: string; loai: string; noiDung: string; href: string; luc: string; moi: boolean };

function luc(s: string) {
  const d = new Date(s);
  const phut = Math.round((Date.now() - d.getTime()) / 60000);
  if (phut < 1) return "vừa xong";
  if (phut < 60) return `${phut} phút trước`;
  if (phut < 24 * 60) return `${Math.floor(phut / 60)} giờ trước`;
  return d.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function ChuongThongBao() {
  const [ds, setDs] = useState<TB[]>([]);
  const [chuaDoc, setChuaDoc] = useState(0);
  const [mo, setMo] = useState(false);
  const khung = useRef<HTMLDivElement>(null);
  const d = usePathname();
  const tai = useCallback(async () => {
    try {
      const r = await fetch("/api/thong-bao", { cache: "no-store" });
      if (!r.ok) return;
      const j = await r.json();
      setDs(j.ds); setChuaDoc(j.chuaDoc);
    } catch {}
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void tai();
    const t = setInterval(() => { if (!document.hidden) void tai(); }, 30000);
    return () => clearInterval(t);
  }, [tai, d]);
  useEffect(() => {
    if (!mo) return;
    const dong = (e: MouseEvent) => { if (khung.current && !khung.current.contains(e.target as Node)) setMo(false); };
    document.addEventListener("mousedown", dong);
    return () => document.removeEventListener("mousedown", dong);
  }, [mo]);
  const bam = () => {
    const moi = !mo;
    setMo(moi);
    if (moi && chuaDoc) { setChuaDoc(0); void fetch("/api/thong-bao", { method: "POST" }); }
  };
  const xoa = (khoa?: string) => {
    setDs((cu) => (khoa ? cu.filter((x) => x.khoa !== khoa) : []));
    void fetch("/api/thong-bao", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(khoa ? { khoa } : {}) });
  };
  return (
    <div ref={khung} className="relative shrink-0">
      <button type="button" onClick={bam} aria-label={`Thông báo${chuaDoc ? ` (${chuaDoc} mới)` : ""}`}
        className="relative flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/10">
        <svg viewBox="0 0 24 24" className={`h-6 w-6 ${chuaDoc > 0 ? "chuong-rung" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {chuaDoc > 0 && (
          <span className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-red-500 px-1 text-center text-[11px] font-bold leading-5 text-white">{chuaDoc > 9 ? "9+" : chuaDoc}</span>
        )}
      </button>
      {mo && (
        <div className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl bg-white text-slate-800 shadow-xl ring-1 ring-slate-200">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
            <span className="font-semibold">Thông báo</span>
            {ds.length > 0 && (
              <button type="button" onClick={() => xoa()} className="rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50">Xóa tất cả</button>
            )}
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            {!ds.length && <p className="px-4 py-6 text-center text-sm text-slate-500">Chưa có thông báo nào trong 14 ngày qua.</p>}
            {ds.map((x) => (
              <div key={x.khoa} className={`flex items-start border-b border-slate-50 hover:bg-slate-50 ${x.moi ? "bg-blue-50/60" : ""}`}>
                <Link href={x.href} onClick={() => setMo(false)} className="block min-w-0 flex-1 py-2.5 pl-4 text-sm">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-doan">{x.moi && <span className="mr-1 inline-block h-2 w-2 rounded-full bg-red-500" />}{x.loai}</span>
                    <span className="text-slate-400">{luc(x.luc)}</span>
                  </div>
                  <div className="mt-0.5">{x.noiDung}</div>
                </Link>
                <button type="button" onClick={() => xoa(x.khoa)} aria-label="Xóa thông báo" title="Xóa"
                  className="m-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-lg leading-none text-slate-400 hover:bg-red-50 hover:text-red-600">×</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
