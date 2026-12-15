"use client";
// Thẻ Xếp hạng trên Tổng quan: tab Tuần / Tháng / Học kỳ / Năm học, chọn tuần / tháng / học kỳ cụ thể, lọc theo khối.
import { useState } from "react";
import { BieuDoCotNgang } from "@/components/bieu-do-tong-quan";
import { so } from "@/lib/bieu-do";
import { TheGon } from "@/components/the-gon";

type Tuan = { id: string; soTuan: number; ten: string; tuNgay: string; thang: string; hk: 1 | 2 };
type Lop = { id: string; ten: string; khoi: number | null };
type Tab = "TUAN" | "THANG" | "HK" | "NAM";
const TAB: { k: Tab; ten: string }[] = [{ k: "TUAN", ten: "Tuần" }, { k: "THANG", ten: "Tháng" }, { k: "HK", ten: "Học kỳ" }, { k: "NAM", ten: "Năm học" }];
const tenThang = (m: string) => `Tháng ${Number(m.slice(5, 7))}/${m.slice(0, 4)}`;

function hangDac(v: (number | null)[]) {
  const ds = [...new Set(v.filter((d): d is number => d !== null))].sort((a, b) => b - a);
  return v.map((d) => (d === null ? null : ds.indexOf(d) + 1));
}

export function TheXepHang({ tuan, lop, diem, lopNoiBat = [], mo = true, tuanMacDinh }: {
  mo?: boolean; tuanMacDinh?: string | null; tuan: Tuan[]; lop: Lop[]; diem: Record<string, Record<string, number>>; lopNoiBat?: string[];
}) {
  const coDiem = tuan.filter((t) => lop.some((l) => diem[l.id]?.[t.id] !== undefined));
  const soLopCo = (t: Tuan) => lop.filter((l) => diem[l.id]?.[t.id] !== undefined).length;
  // Mặc định: tuần gần nhất đã chấm từ một nửa số lớp trở lên.
  const cuoi = [...coDiem].reverse().find((t) => soLopCo(t) * 2 >= lop.length) ?? coDiem[coDiem.length - 1];
  const thangDs = [...new Set(coDiem.map((t) => t.thang))];
  const hkDs = [...new Set(coDiem.map((t) => t.hk))];
  const khoiDs = [...new Set(lop.map((l) => l.khoi))].filter((k): k is number => k !== null).sort((a, b) => a - b);
  const khoiMinh = lop.find((l) => lopNoiBat.includes(l.id))?.khoi ?? null;

  const [tab, datTab] = useState<Tab>("TUAN");
  const [tuanId, datTuan] = useState(coDiem.find((t) => t.id === tuanMacDinh)?.id ?? cuoi?.id ?? "");
  const [thang, datThang] = useState(cuoi?.thang ?? "");
  const [hk, datHk] = useState<number>(cuoi?.hk ?? 1);
  const [khoi, datKhoi] = useState<string>(khoiMinh !== null && khoiDs.length > 1 ? String(khoiMinh) : "");

  const kq = (() => {
    const ky = tab === "TUAN" ? coDiem.filter((t) => t.id === tuanId)
      : tab === "THANG" ? coDiem.filter((t) => t.thang === thang)
      : tab === "HK" ? coDiem.filter((t) => t.hk === hk) : coDiem;
    const tong = lop.map((l) => {
      const v = ky.map((t) => diem[l.id]?.[t.id]).filter((x): x is number => x !== undefined);
      return v.length ? Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100 : null;
    });
    const hang = hangDac(tong);
    // Tuần: so với tuần có điểm liền trước để biết lên / xuống bậc.
    let hangTruoc: (number | null)[] = [];
    if (tab === "TUAN") {
      const i = coDiem.findIndex((t) => t.id === tuanId);
      const tr = i > 0 ? coDiem[i - 1] : null;
      if (tr) hangTruoc = hangDac(lop.map((l) => diem[l.id]?.[tr.id] ?? null));
    }
    const ds = lop.map((l, i) => ({ l, tong: tong[i], hang: hang[i], truoc: hangTruoc[i] ?? null }))
      .filter((d) => d.tong !== null && (!khoi || String(d.l.khoi) === khoi))
      .sort((a, b) => a.hang! - b.hang! || a.l.ten.localeCompare(b.l.ten, "vi", { numeric: true }));
    return { soTuan: ky.length, ds };
  })();

  if (!cuoi) return <TheGon tieuDe="Xếp hạng thi đua" tom="Chưa có điểm tuần nào" mo={mo}><p className="text-sm italic text-slate-400">Chưa có điểm tuần nào.</p></TheGon>;
  const minh = kq.ds.find((d) => lopNoiBat.includes(d.l.id));
  const nhanKy = tab === "TUAN" ? coDiem.find((t) => t.id === tuanId)?.ten : tab === "THANG" ? tenThang(thang) : tab === "HK" ? `Học kỳ ${hk}` : "Năm học";
  const tom = minh ? `${nhanKy}: lớp ${minh.l.ten} hạng ${minh.hang}/${kq.ds.length}`
    : `${nhanKy}: ${kq.ds.filter((d) => d.hang === 1).map((d) => d.l.ten).join(", ")} dẫn đầu`;

  const chon = "rounded-md border border-slate-300 bg-white px-2 py-1 text-sm";
  return (
    <TheGon tieuDe="Xếp hạng thi đua" tom={tom} mo={mo}>
      <div role="tablist" className="grid grid-cols-4 rounded-lg bg-slate-100 p-1 text-sm">
        {TAB.map((t) => (
          <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} onClick={() => datTab(t.k)}
            className={`rounded-md px-2 py-1.5 font-medium ${tab === t.k ? "bg-white text-doan shadow-sm" : "text-slate-600"}`}>{t.ten}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {tab === "TUAN" && (
          <select className={chon} value={tuanId} onChange={(e) => datTuan(e.target.value)} aria-label="Chọn tuần">
            {[...coDiem].reverse().map((t) => <option key={t.id} value={t.id}>{t.ten}{soLopCo(t) < lop.length ? ` (${soLopCo(t)}/${lop.length} lớp)` : ""}</option>)}
          </select>
        )}
        {tab === "THANG" && (
          <select className={chon} value={thang} onChange={(e) => datThang(e.target.value)} aria-label="Chọn tháng">
            {[...thangDs].reverse().map((m) => <option key={m} value={m}>{tenThang(m)}</option>)}
          </select>
        )}
        {tab === "HK" && (
          <select className={chon} value={hk} onChange={(e) => datHk(Number(e.target.value))} aria-label="Chọn học kỳ">
            {hkDs.map((h) => <option key={h} value={h}>Học kỳ {h}</option>)}
          </select>
        )}
        {khoiDs.length > 1 && (
          <select className={chon} value={khoi} onChange={(e) => datKhoi(e.target.value)} aria-label="Lọc theo khối">
            <option value="">Toàn trường</option>
            {khoiDs.map((k) => <option key={k} value={k}>Khối {k}{k === khoiMinh ? " (lớp bạn)" : ""}</option>)}
          </select>
        )}
        <span className="text-xs text-slate-500">
          {tab === "TUAN" ? "Điểm tuần" : `Tổng điểm ${kq.soTuan} tuần`} · {kq.ds.length} lớp · chạm vào lớp để xem chi tiết
        </span>
      </div>
      <BieuDoCotNgang cham
        ds={kq.ds.map((d) => ({
          nhan: d.l.ten, gt: d.tong!, hang: d.hang, noiBat: lopNoiBat.includes(d.l.id),
          chuThich: tab === "TUAN" && d.truoc !== null
            ? (d.truoc === d.hang ? "giữ hạng" : d.truoc > d.hang! ? `▲ ${d.truoc - d.hang!} bậc` : `▼ ${d.hang! - d.truoc} bậc`)
            : tab === "TUAN" ? `hạng ${d.hang}` : `hạng ${d.hang}, TB ${so(d.tong! / Math.max(1, kq.soTuan))}/tuần`,
        }))} />
    </TheGon>
  );
}
