"use client";
// Biểu đồ đường: điểm tuần của các lớp qua cả năm. Các lớp được chọn có màu, các lớp khác là đường xám mờ phía sau.
import { useState } from "react";
import { BieuDoDuong, type Chuoi } from "@/components/bieu-do-tong-quan";
import { MAU, mauTheoHang } from "@/lib/bieu-do";
import { ngayVN } from "@/lib/dinh-dang";

type Tuan = { id: string; soTuan: number; ten: string; tuNgay: string };
type Lop = { id: string; ten: string; khoi: number | null };
const BANG_MAU = [MAU.xanh, MAU.cam, MAU.ngoc, MAU.tim, MAU.vang, MAU.hong, "#0e7490", "#65a30d", "#7c2d12", "#475569"];

/** lopNoiBat: GVCN/cán bộ lớp — chỉ chọn Lớp mình / Khối mình / Toàn trường. */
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
  if (xem === "tat-ca") chon = theoHang([...lop]).map((c) => (c.id === lopNoiBat ? { ...c, mau: MAU.xanh } : c));
  else if (xem === "dau") chon = theoHang(lop.filter((l) => hang(l.id) <= 3));
  else if (xem === "cuoi") chon = theoHang(lop.filter((l) => hang(l.id) >= hangCuoi - 2));
  else if (xem.startsWith("khoi:")) {
    const ds = lop.filter((l) => String(l.khoi) === xem.slice(5));
    const khac = BANG_MAU.slice(1);
    chon = ds.map((l, i) => ({ id: l.id, mau: l.id === lopNoiBat ? MAU.xanh : khac[i % khac.length] }));
  } else {
    chon = [{ id: xem.slice(4), mau: MAU.xanh }];
  }
  // Điểm trung bình toàn trường mỗi tuần (các lớp có điểm).
  const tb = coDiem.map((t) => {
    const v = lop.map((l) => diem[l.id]?.[t.id]).filter((x): x is number => x !== undefined);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null;
  });
  const lopToi = lop.find((l) => l.id === lopNoiBat);
  const ten = (id: string) => lop.find((l) => l.id === id)?.ten ?? "";
  const chuoi: Chuoi[] = [
    ...lop.filter((l) => !chon.some((c) => c.id === l.id)).map((l) => ({ ten: l.ten, nen: true, gt: coDiem.map((t) => diem[l.id]?.[t.id] ?? null) })),
    ...chon.map((c) => ({ ten: `${ten(c.id)} (hạng ${hang(c.id)})`, mau: c.mau, gt: coDiem.map((t) => diem[c.id]?.[t.id] ?? null) })),
    { ten: "TB toàn trường", mau: "#334155", net: true, gt: tb },
  ];
  return (
    <BieuDoDuong caoLon tieuDe="Điểm các lớp qua các tuần" donVi=" điểm" anChuGiai={xem === "tat-ca"}
      dauKhung={<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <select className="w-fit rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" value={xem} onChange={(e) => datXem(e.target.value)} aria-label="Xem lớp">
          {lopToi ? (<>
            <option value={`lop:${lopToi.id}`}>Lớp {lopToi.ten}</option>
            {lopToi.khoi !== null && <option value={`khoi:${lopToi.khoi}`}>Khối {lopToi.khoi}</option>}
            <option value="tat-ca">Toàn trường</option>
          </>) : (<>
            <option value="tat-ca">Toàn trường</option>
            {khoiDs.map((k) => <option key={k} value={`khoi:${k}`}>Khối {k}</option>)}
            <option value="dau">Top 3</option>
            <option value="cuoi">3 lớp xếp cuối</option>
            {lop.map((l) => <option key={l.id} value={`lop:${l.id}`}>Lớp {l.ten}</option>)}
          </>)}
        </select>
        {xem === "tat-ca" && (
          <span className="flex flex-wrap items-center gap-x-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1"><svg width="18" height="8" aria-hidden><line x1="0" x2="18" y1="4" y2="4" stroke="#334155" strokeWidth="2" strokeDasharray="4 3" /></svg>TB toàn trường</span>
            {lopToi && <span className="inline-flex items-center gap-1"><svg width="18" height="8" aria-hidden><line x1="0" x2="18" y1="4" y2="4" stroke={MAU.xanh} strokeWidth="2" /></svg>Lớp {lopToi.ten}</span>}
          </span>
        )}
      </div>}
      nhanX={coDiem.map((t) => `T${t.soTuan}`)} nhanDayDu={coDiem.map((t) => `${t.ten} (${ngayVN(t.tuNgay)})`)} chuoi={chuoi} />
  );
}
