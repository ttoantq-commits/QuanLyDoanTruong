"use client";
// Ô chọn (combobox) chuyển trang: mỗi lựa chọn là một đường dẫn.
import { useRouter } from "next/navigation";

export function ChonDieuHuong({ nhan, ds, chon }: { nhan: string; ds: { href: string; ten: string }[]; chon: string }) {
  const r = useRouter();
  return (
    <label className="block min-w-0 flex-1">
      <span className="nhan">{nhan}</span>
      <select className="o-nhap" value={chon} onChange={(e) => r.push(e.target.value)}>
        {ds.map((x) => <option key={x.href} value={x.href}>{x.ten}</option>)}
      </select>
    </label>
  );
}
