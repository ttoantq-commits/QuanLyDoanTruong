"use client";
import { useRouter, usePathname } from "next/navigation";
import { ngayThuVN, ngayVN } from "@/lib/dinh-dang";

export function ChonTuan({ ds, chon }: { ds: { id: string; ten: string; tuNgay: string; denNgay: string; trangThai: string; daNhap?: number }[]; chon: string }) {
  const r = useRouter();
  const path = usePathname();
  const t = ds.find((x) => x.id === chon);
  return (
    <>
    <select className="o-nhap" value={chon} onChange={(e) => r.push(`${path}?tuan=${e.target.value}`)}>
      {ds.map((t) => (
        <option key={t.id} value={t.id}>
          {t.ten} ({ngayVN(t.tuNgay)} – {ngayVN(t.denNgay)}){t.trangThai === "DA_CHOT" ? " · đã chốt" : ""}
        </option>
      ))}
    </select>
    {t && <p className="mt-1 text-sm text-slate-600">{ngayThuVN(t.tuNgay)} → {ngayThuVN(t.denNgay)}</p>}
    </>
  );
}
