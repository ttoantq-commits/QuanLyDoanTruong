"use client";
// Ô chọn (combobox) chuyển trang: mỗi lựa chọn là một đường dẫn.
import { useRouter } from "next/navigation";

export function ChonDieuHuong({ nhan, ds, chon, ngang }: { nhan: string; ds: { href: string; ten: string }[]; chon: string; ngang?: boolean }) {
  const r = useRouter();
  return (
    <label className={ngang ? "flex items-center gap-3" : "block min-w-0 flex-1"}>
      <span className={ngang ? "text-sm font-semibold" : "nhan"}>{nhan}</span>
      <select className={ngang ? "o-nhap w-auto min-w-32" : "o-nhap"} value={chon} onChange={(e) => r.push(e.target.value)}>
        {ds.map((x) => <option key={x.href} value={x.href}>{x.ten}</option>)}
      </select>
    </label>
  );
}
