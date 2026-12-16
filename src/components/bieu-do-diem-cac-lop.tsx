"use client";
// Biểu đồ đường: điểm tuần của các lớp qua cả năm. Chỉ vẽ các lớp được chọn (+ đường TB toàn trường).
import { useState } from "react";
import { BieuDoDuong, type Chuoi } from "@/components/bieu-do-tong-quan";
import { ngayVN } from "@/lib/dinh-dang";

type Tuan = { id: string; soTuan: number; ten: string; tuNgay: string };
type Lop = { id: string; ten: string; khoi: number | null };
// 10 màu dễ phân biệt (không trùng xanh dương của "lớp mình", không xám như đường TB).
const BANG_MAU = ["#e6194b", "#3cb44b", "#f58231", "#911eb4", "#42d4f4", "#f032e6", "#9a6324", "#bfa100", "#469990", "#800000"];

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

  // Màu theo số lớp được chọn: ≤10 lớp dùng 10 màu tách biệt; nhiều hơn thì chia đều vòng màu, xen đậm/nhạt.
  // Lớp của GVCN luôn màu xanh dương đậm.
  const toMau = (ds: Lop[]) => {
    const khac = ds.filter((l) => l.id !== lopNoiBat);
    const bang = (n: number) => (n <= BANG_MAU.length ? BANG_MAU.slice(0, n)
      : Array.from({ length: n }, (_, i) => `hsl(${Math.round((i * 360) / n)} ${i % 2 ? 80 : 65}% ${i % 2 ? 32 : 48}%)`));
    const b = bang(khac.length);
    return ds.map((l) => ({ id: l.id, mau: l.id === lopNoiBat ? "#1d4ed8" : b[khac.indexOf(l)] }));
  };
  const theoHang = (ds: Lop[]) => toMau(ds.sort((a, b) => hang(a.id) - hang(b.id)));
  let chon: { id: string; mau: string }[] = [];
  if (xem === "tat-ca") chon = theoHang([...lop]);
  else if (xem === "dau") chon = theoHang(lop.filter((l) => hang(l.id) <= 5));
  else if (xem === "cuoi") chon = theoHang(lop.filter((l) => hang(l.id) >= hangCuoi - 4));
  else if (xem.startsWith("khoi:")) chon = toMau(lop.filter((l) => String(l.khoi) === xem.slice(5)));
  else chon = [{ id: xem.slice(4), mau: "#1d4ed8" }];
  // Điểm trung bình toàn trường mỗi tuần (các lớp có điểm).
  const tb = coDiem.map((t) => {
    const v = lop.map((l) => diem[l.id]?.[t.id]).filter((x): x is number => x !== undefined);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null;
  });
  const lopToi = lop.find((l) => l.id === lopNoiBat);
  const ten = (id: string) => lop.find((l) => l.id === id)?.ten ?? "";
  const chuoi: Chuoi[] = [
    ...chon.map((c) => ({ ten: `${ten(c.id)} (hạng ${hang(c.id)})`, mau: c.mau, gt: coDiem.map((t) => diem[c.id]?.[t.id] ?? null) })),
    { ten: "TB toàn trường", mau: "#334155", net: true, gt: tb },
  ];
  return (
    <BieuDoDuong caoLon tieuDe="Điểm các lớp qua các tuần" donVi=" điểm"
      dauKhung={<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <select className="w-fit rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" value={xem} onChange={(e) => datXem(e.target.value)} aria-label="Xem lớp">
          {lopToi ? (<>
            <option value={`lop:${lopToi.id}`}>Lớp {lopToi.ten}</option>
            {lopToi.khoi !== null && <option value={`khoi:${lopToi.khoi}`}>Khối {lopToi.khoi}</option>}
            <option value="tat-ca">Toàn trường</option>
          </>) : (<>
            <option value="tat-ca">Toàn trường</option>
            {khoiDs.map((k) => <option key={k} value={`khoi:${k}`}>Khối {k}</option>)}
            <option value="dau">Top 5 đầu</option>
            <option value="cuoi">Top 5 cuối</option>
          </>)}
        </select>
      </div>}
      nhanX={coDiem.map((t) => `T${t.soTuan}`)} nhanDayDu={coDiem.map((t) => `${t.ten} (${ngayVN(t.tuNgay)})`)} chuoi={chuoi} />
  );
}
