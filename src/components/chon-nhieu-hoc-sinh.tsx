"use client";
// Chọn nhiều học sinh trong danh sách lớp: gõ để tìm (không cần dấu), tích chọn. Không chọn ai = cả lớp.
import { useState } from "react";
import { boDau } from "@/lib/dinh-dang";

const chuan = (s: string) => boDau(s).toLowerCase().replace(/\s+/g, " ").trim();

export function ChonNhieuHocSinh({ name, ds }: { name: string; ds: { id: string; hoTen: string }[] }) {
  const [tim, datTim] = useState("");
  const [chon, datChon] = useState<string[]>([]);
  const loc = tim ? ds.filter((h) => chuan(h.hoTen).includes(chuan(tim))) : ds;
  const doi = (id: string) => datChon((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  if (ds.length === 0) return <p className="rounded-lg bg-white px-3 py-2 text-sm text-slate-600">Cả lớp</p>;
  return (
    <div className="space-y-2">
      {chon.map((id) => <input key={id} type="hidden" name={name} value={id} />)}
      <div className="flex flex-wrap items-center gap-1.5">
        {chon.length === 0 ? (
          <span className="huy-hieu bg-slate-200 text-slate-700">Cả lớp (chưa chọn học sinh)</span>
        ) : (
          <>
            {chon.map((id) => (
              <button key={id} type="button" onClick={() => doi(id)} className="huy-hieu bg-blue-100 text-doan">
                {ds.find((h) => h.id === id)?.hoTen} ✕
              </button>
            ))}
            <button type="button" onClick={() => datChon([])} className="text-xs text-slate-500 underline">Bỏ chọn hết</button>
          </>
        )}
      </div>
      <input className="o-nhap" type="search" placeholder="Gõ để tìm tên…" value={tim} onChange={(e) => datTim(e.target.value)} />
      <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white">
        {loc.map((h) => (
          <label key={h.id} className="flex cursor-pointer items-center gap-2 border-b border-slate-100 px-3 py-2 text-sm last:border-0">
            <input type="checkbox" className="h-4 w-4" checked={chon.includes(h.id)} onChange={() => doi(h.id)} />
            {h.hoTen}
          </label>
        ))}
        {loc.length === 0 && <p className="px-3 py-2 text-xs text-amber-700">Không có tên nào khớp “{tim}”.</p>}
      </div>
    </div>
  );
}
