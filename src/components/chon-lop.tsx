"use client";
import { useRouter, usePathname } from "next/navigation";

export function ChonLop({ ds, chon, className = "o-nhap" }: { ds: { id: string; ten: string }[]; chon: string; className?: string }) {
  const r = useRouter();
  const path = usePathname();
  return (
    <select className={className} value={chon} onChange={(e) => r.push(`${path}?lop=${e.target.value}`)}>
      {ds.map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
    </select>
  );
}
