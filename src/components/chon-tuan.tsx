"use client";
import { useRouter, usePathname } from "next/navigation";

export function ChonTuan({ ds, chon }: { ds: { id: string; ten: string; tuNgay: string; denNgay: string; trangThai: string; daNhap?: number }[]; chon: string }) {
  const r = useRouter();
  const path = usePathname();
  const dd = (s: string) => s.slice(8, 10) + "/" + s.slice(5, 7);
  return (
    <select className="o-nhap" value={chon} onChange={(e) => r.push(`${path}?tuan=${e.target.value}`)}>
      {ds.map((t) => (
        <option key={t.id} value={t.id}>
          {t.ten} ({dd(t.tuNgay)}–{dd(t.denNgay)}){t.trangThai === "DA_CHOT" ? " · đã chốt" : ""}
        </option>
      ))}
    </select>
  );
}
