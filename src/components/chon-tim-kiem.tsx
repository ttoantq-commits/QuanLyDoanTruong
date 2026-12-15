"use client";
// Ô chọn có tìm kiếm: gõ vài chữ (không cần dấu) để lọc, nhưng chỉ chọn được giá trị có trong danh sách.
import { useState } from "react";
import { boDau } from "@/lib/dinh-dang";

const chuan = (s: string) => boDau(s).toLowerCase().replace(/\s+/g, " ").trim();

export function ChonTimKiem({ name, ds, required, giaTri, macDinh, dauDong, onChon, disabled, ngang }: {
  name: string; ds: { value: string; label: string }[]; required?: boolean;
  giaTri?: string; macDinh?: string; dauDong?: { value: string; label: string }; onChon?: (v: string) => void; disabled?: boolean;
  /** Ô tìm và ô chọn nằm cùng một hàng (gọn trên màn rộng). */
  ngang?: boolean;
}) {
  const [tim, datTim] = useState("");
  const [chonNoi, datChonNoi] = useState(macDinh ?? "");
  const chon = giaTri ?? chonNoi;
  const loc = tim ? ds.filter((x) => chuan(x.label).includes(chuan(tim))) : ds;
  const hienThi = chon && !loc.some((x) => x.value === chon) ? [...ds.filter((x) => x.value === chon), ...loc] : loc;
  const doi = (v: string) => { datChonNoi(v); onChon?.(v); };
  return (
    <div className={ngang ? "flex flex-wrap gap-2 [&>input]:min-w-[8rem] [&>input]:flex-1 [&>select]:min-w-[10rem] [&>select]:flex-[2] [&>p]:basis-full" : "space-y-2"}>
      {ds.length > 8 && (
        <input className={ngang ? "o-nhap w-auto" : "o-nhap"} type="search" placeholder="Gõ để tìm tên…" value={tim} disabled={disabled}
          onChange={(e) => {
            datTim(e.target.value);
            const l = e.target.value ? ds.filter((x) => chuan(x.label).includes(chuan(e.target.value))) : [];
            if (l.length === 1) doi(l[0].value);
          }} />
      )}
      <select name={name} className={ngang ? "o-nhap w-auto" : "o-nhap"} required={required} value={chon} disabled={disabled} onChange={(e) => doi(e.target.value)}>
        {dauDong ? <option value={dauDong.value}>{dauDong.label}</option> : <option value="" disabled>— Chọn —</option>}
        {hienThi.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
      </select>
      {tim && loc.length === 0 && <p className="text-xs text-amber-700">Không có tên nào khớp “{tim}”.</p>}
    </div>
  );
}
