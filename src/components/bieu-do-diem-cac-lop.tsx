"use client";
// Biểu đồ đường: điểm tuần của các lớp qua cả năm. Các lớp được chọn có màu, các lớp khác là đường xám mờ phía sau.
import { useState } from "react";
import { BieuDoDuong, type Chuoi } from "@/components/bieu-do-tong-quan";
import { MAU, mauTheoHang } from "@/lib/bieu-do";
import { ngayVN } from "@/lib/dinh-dang";

type Tuan = { id: string; soTuan: number; ten: string; tuNgay: string };
type Lop = { id: string; ten: string; khoi: number | null };
const BANG_MAU = [MAU.xanh, MAU.cam, MAU.ngoc, MAU.tim, MAU.vang, MAU.hong, "#0e7490", "#65a30d", "#7c2d12", "#475569"];

export function BieuDoDiemCacLop({ tuan, lop, diem, lopNoiBat }: {
  tuan: Tuan[]; lop: Lop[]; diem: Record<string, Record<string, number>>; lopNoiBat?: string;
}) {
  const coDiem = tuan.filter((t) => lop.some((l) => diem[l.id]?.[t.id] !== undefined));
  const [xem, datXem] = useState(lopNoiBat ? `lop:${lopNoiBat}` : "tat-ca");
  if (coDiem.length < 2) return null;
  // Hạng theo tổng điểm cả năm (bằng điểm cùng hạng).
  const tong = Object.fromEntries(lop.map((l) => [l.id, coDiem.reduce((a, t) => a + (diem[l.id]?.[t.id] ?? 0), 0)]));
  const muc = [...new Set(lop.map((l) => tong[l.id]))].sort((a, b) => b - a);
  const hang = (id: string) => muc.indexOf(tong[id]) + 1;
  const hangCuoi = muc.length;
  const khoiDs = [...new Set(lop.map((l) => l.khoi).filter((k): k is number => k !== null))].sort((a, b) => a - b);

  const theoHang = (ds: Lop[]) => ds.sort((a, b) => hang(a.id) - hang(b.id)).map((l) => ({ id: l.id, mau: mauTheoHang(hang(l.id), hangCuoi) ?? MAU.xanh }));
  let chon: { id: string; mau: string }[] = [];
  if (xem === "tat-ca") chon = theoHang([...lop]);
  else if (xem === "dau") chon = theoHang(lop.filter((l) => hang(l.id) <= 3));
  else if (xem === "cuoi") chon = theoHang(lop.filter((l) => hang(l.id) >= hangCuoi - 2));
  else if (xem.startsWith("khoi:")) {
    chon = lop.filter((l) => String(l.khoi) === xem.slice(5)).map((l, i) => ({ id: l.id, mau: BANG_MAU[i % BANG_MAU.length] }));
  } else {
    chon = [{ id: xem.slice(4), mau: MAU.xanh }];
  }
  const ten = (id: string) => lop.find((l) => l.id === id)?.ten ?? "";
  const chuoi: Chuoi[] = [
    ...lop.filter((l) => !chon.some((c) => c.id === l.id)).map((l) => ({ ten: l.ten, nen: true, gt: coDiem.map((t) => diem[l.id]?.[t.id] ?? null) })),
    ...chon.map((c) => ({ ten: `${ten(c.id)} (hạng ${hang(c.id)})`, mau: c.mau, gt: coDiem.map((t) => diem[c.id]?.[t.id] ?? null) })),
  ];
  return (
    <BieuDoDuong tieuDe="Điểm các lớp qua các tuần" donVi=" điểm" anChuGiai={xem === "tat-ca"}
      dauKhung={
        <select className="w-fit rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" value={xem} onChange={(e) => datXem(e.target.value)} aria-label="Xem lớp">
          <option value="tat-ca">Toàn trường</option>
          {khoiDs.map((k) => <option key={k} value={`khoi:${k}`}>Khối {k}</option>)}
          <option value="dau">Top 3</option>
          <option value="cuoi">3 lớp xếp cuối</option>
          {lop.map((l) => <option key={l.id} value={`lop:${l.id}`}>Lớp {l.ten}</option>)}
        </select>
      }
      nhanX={coDiem.map((t) => `T${t.soTuan}`)} nhanDayDu={coDiem.map((t) => `${t.ten} (${ngayVN(t.tuNgay)})`)} chuoi={chuoi} />
  );
}
