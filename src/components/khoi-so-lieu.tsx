// Các khối số liệu trên Tổng quan: toàn trường (quản trị, BGH), lớp mình (GVCN, cán bộ lớp), quản trị tài khoản.
import Link from "next/link";
import type { SoLieuCoDo, SoLieuTongQuan, soLieuQuanTri } from "@/lib/services/tong-quan-so-lieu";
import { BieuDoDuong, BieuDoTron } from "@/components/bieu-do-tong-quan";
import { TheXepHang } from "@/components/the-xep-hang";
import { TheGon } from "@/components/the-gon";
import { MAU, so } from "@/lib/bieu-do";
import { ngayVN } from "@/lib/dinh-dang";

const nhanTuan = (s: SoLieuTongQuan) => s.tuan.map((t) => `T${t.soTuan}`);
const nhanTuanDayDu = (s: SoLieuTongQuan) => s.tuan.map((t) => `${t.ten} (${ngayVN(t.tuNgay)})`);
const tb = (v: number[]) => (v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null);

function O({ nhan, gt, phu, mau }: { nhan: string; gt: React.ReactNode; phu?: React.ReactNode; mau?: string }) {
  return (
    <div className="the min-w-0 px-3 py-2">
      <div className="truncate text-xs text-slate-500">{nhan}</div>
      <div className={`text-lg font-bold leading-snug ${mau ?? ""}`}>{gt}</div>
      {phu && <div className="line-clamp-2 text-xs text-slate-500">{phu}</div>}
    </div>
  );
}

/** ▲ 2 / ▼ 1 so với trước. hangTot: số nhỏ là tốt (thứ hạng). */
function Doi({ nay, truoc, hangTot, xauKhiTang }: { nay: number | null; truoc: number | null; hangTot?: boolean; xauKhiTang?: boolean }) {
  if (nay === null || truoc === null || nay === truoc) return nay !== null && truoc !== null ? <span>Không đổi</span> : null;
  const tang = nay > truoc;
  const tot = hangTot ? !tang : xauKhiTang ? !tang : tang;
  if (hangTot) return <span className={tot ? "text-green-700" : "text-red-700"}>{tot ? "▲" : "▼"} {Math.abs(nay - truoc)} bậc</span>;
  return <span className={tot ? "text-green-700" : "text-red-700"}>{tang ? "▲" : "▼"} {so(Math.abs(nay - truoc))}</span>;
}

/** Tuần có số liệu: đã có lớp được chấm hoặc có lượt ghi nhận (tuần chưa chấm không tính là 0). */
const coSoTuan = (s: SoLieuTongQuan, tuanId: string) =>
  Object.keys(s.hangTuan[tuanId] ?? {}).length > 0 || (s.demTuan[tuanId]?.tot ?? 0) + (s.demTuan[tuanId]?.xau ?? 0) > 0;

function diemTbKhoi(s: SoLieuTongQuan, khoi: number | null, tuanId: string) {
  return tb(s.lop.filter((l) => khoi === null || l.khoi === khoi).map((l) => s.diem[l.id]?.[tuanId]).filter((v): v is number => v !== undefined));
}

function BangNhiet({ s, lopNoiBat }: { s: SoLieuTongQuan; lopNoiBat?: string[] }) {
  if (!s.tuan.length) return null;
  // Ít nhất 10 tuần gần nhất tính đến tuần cuối của kỳ đang xem (kỳ dài hơn thì hiện cả kỳ).
  const cuoi = Math.max(...s.tuan.map((t) => t.soTuan));
  const dau = Math.min(...s.tuan.map((t) => t.soTuan));
  const tuan = s.namTuan.filter((t) => t.soTuan <= cuoi).filter((t, _i, a) => t.soTuan >= dau || a.filter((x) => x.soTuan > t.soTuan).length < 10);
  const hang: Record<string, Record<string, number>> = {};
  for (const t of tuan) {
    const ds = s.lop.map((l) => s.diemNam[l.id]?.[t.id]).filter((v): v is number => v !== undefined);
    const muc = [...new Set(ds)].sort((a, b) => b - a); // dense rank: điểm cao hạng cao
    hang[t.id] = Object.fromEntries(s.lop.filter((l) => s.diemNam[l.id]?.[t.id] !== undefined).map((l) => [l.id, muc.indexOf(s.diemNam[l.id][t.id]) + 1]));
  }
  const mauHang = (h: number, n: number) => {
    const ramp = ["#1757ac", "#2370cd", "#338ced", "#6aabf1", "#9dc8f7", "#cce3fd"];
    return ramp[Math.min(ramp.length - 1, Math.floor(((h - 1) / Math.max(1, n)) * ramp.length))];
  };
  return (
    <TheGon mo tieuDe="Thứ hạng từng tuần" tom={`${s.lop.length} lớp × ${tuan.length} tuần`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-max table-fixed border-separate border-spacing-0.5 text-center text-xs">
          <thead><tr><th className="sticky left-0 w-14 bg-white px-1 text-left font-medium text-slate-500">Lớp</th>
            {tuan.map((t) => <th key={t.id} className="min-w-8 font-medium text-slate-500">T{t.soTuan}</th>)}</tr></thead>
          <tbody>
            {s.tong.map((d) => {
              const l = s.lop.find((x) => x.id === d.lopId)!;
              return (
                <tr key={l.id}>
                  <td className={`sticky left-0 bg-white px-1 text-left ${lopNoiBat?.includes(l.id) ? "font-bold text-orange-700" : ""}`}>{l.ten}</td>
                  {tuan.map((t) => {
                    const h = hang[t.id]?.[l.id];
                    const n = Math.max(0, ...Object.values(hang[t.id] ?? {}));
                    return (
                      <td key={t.id} title={h ? `${l.ten} · ${t.ten}: hạng ${h}, ${so(s.diemNam[l.id][t.id])} điểm` : undefined}
                        className="h-6 rounded" style={h ? { background: mauHang(h, n), color: h <= n / 2 ? "#fff" : "#191919" } : undefined}>
                        {h ?? ""}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </TheGon>
  );
}

type Y = { loai: "tot" | "xau" | "tt"; chu: React.ReactNode };
const DAU = { tot: "▲", xau: "▼", tt: "•" } as const;
const MAU_Y = { tot: "text-green-700", xau: "text-red-700", tt: "text-slate-500" } as const;

function NhanDinh({ tieuDe, ds }: { tieuDe: string; ds: Y[] }) {
  if (!ds.length) return null;
  const dong = (y: Y, i: number) => (
    <li key={i} className="flex gap-2"><span className={`shrink-0 ${MAU_Y[y.loai]}`}>{DAU[y.loai]}</span><span className="min-w-0">{y.chu}</span></li>
  );
  return (
    <section className="the space-y-2">
      <h3 className="font-semibold">{tieuDe}</h3>
      <ul className="space-y-1.5 text-sm">{ds.slice(0, 3).map(dong)}</ul>
      {ds.length > 3 && (
        <details className="group text-sm">
          <summary className="cursor-pointer list-none text-doan [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">+{ds.length - 3} ý ▾</span><span className="hidden group-open:inline">Thu gọn ▴</span>
          </summary>
          <ul className="mt-1.5 space-y-1.5">{ds.slice(3).map((y, i) => dong(y, i + 3))}</ul>
        </details>
      )}
    </section>
  );
}

const noi = (ds: string[], toiDa = 6) => (ds.length > toiDa ? `${ds.slice(0, toiDa).join(", ")}…` : ds.join(", "));
const tuanCoDiem = (s: SoLieuTongQuan) => s.tuan.filter((t) => Object.keys(s.hangTuan[t.id] ?? {}).length > 0);

/** Điểm cần chú ý cho Bí thư Đoàn, Phụ trách, Quản trị, BGH. */
function nhanDinhTruong(s: SoLieuTongQuan): Y[] {
  const ten = (id: string) => s.lop.find((l) => l.id === id)?.ten ?? "";
  const ds: Y[] = [];
  const tcd = tuanCoDiem(s);
  const moiNhat = tcd[tcd.length - 1];
  if (moiNhat) {
    const chua = s.lop.filter((l) => s.hangTuan[moiNhat.id][l.id] === undefined).map((l) => l.ten);
    if (chua.length) ds.push({ loai: "xau", chu: <>{moiNhat.ten}: <b>{chua.length}</b> lớp chưa có điểm ({noi(chua)}).</> });
  }
  // So sánh trên các tuần đã chấm từ một nửa số lớp trở lên (tránh tuần mới chấm vài lớp).
  const du = tcd.filter((t) => Object.keys(s.hangTuan[t.id]).length * 2 >= s.lop.length);
  const cuoi = du[du.length - 1], truoc = du[du.length - 2];
  if (cuoi) {
    const h = s.hangTuan[cuoi.id];
    const nhat = Object.keys(h).filter((l) => h[l] === 1).map(ten);
    ds.push({ loai: "tot", chu: <>Nhất {cuoi.ten}: <b>{nhat.join(", ")}</b>.</> });
    if (truoc) {
      const ht = s.hangTuan[truoc.id];
      const doi = Object.keys(h).filter((l) => ht[l] !== undefined).map((l) => ({ l, d: ht[l] - h[l] }));
      const len = doi.filter((x) => x.d >= 3).sort((a, b) => b.d - a.d);
      const xuong = doi.filter((x) => x.d <= -3).sort((a, b) => a.d - b.d);
      if (len.length) ds.push({ loai: "tot", chu: <>Lên hạng: {len.slice(0, 5).map((x) => `${ten(x.l)} ▲${x.d}`).join(", ")}.</> });
      if (xuong.length) ds.push({ loai: "xau", chu: <>Tụt hạng: {xuong.slice(0, 5).map((x) => `${ten(x.l)} ▼${-x.d}`).join(", ")}.</> });
      const nhomCuoi = (tid: string) => {
        const hh = s.hangTuan[tid]; const n = Math.max(0, ...Object.values(hh));
        return new Set(Object.keys(hh).filter((l) => n > 3 && hh[l] > n - 3));
      };
      const a = nhomCuoi(cuoi.id), b = nhomCuoi(truoc.id);
      const lienTiep = [...a].filter((l) => b.has(l)).map(ten);
      if (lienTiep.length) ds.push({ loai: "xau", chu: <>2 tuần liền ở nhóm cuối: <b>{lienTiep.join(", ")}</b>.</> });
    }
  }
  const vp = s.lop.map((l) => ({ l: l.ten, n: (s.demLop[l.id]?.viPham ?? 0) + (s.demLop[l.id]?.hocKem ?? 0) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  if (vp.length) ds.push({ loai: "xau", chu: <>Nhiều vi phạm: {vp.slice(0, 3).map((x) => `${x.l} (${x.n})`).join(", ")}.</> });
  const tongLoi = s.loiTruong.reduce((a, x) => a + x.so, 0);
  if (s.loiTruong[0]) ds.push({ loai: "tt", chu: <>Lỗi nhiều nhất: <b>{s.loiTruong[0].ten}</b> ({Math.round((s.loiTruong[0].so / tongLoi) * 100)}%).</> });
  return ds;
}

/** Nhận định nhanh cho GVCN, cán bộ lớp về lớp mình. */
function nhanDinhLop(s: SoLieuTongQuan, lopId: string): Y[] {
  const lop = s.lop.find((l) => l.id === lopId)!;
  const ds: Y[] = [];
  const tcd = tuanCoDiem(s).filter((t) => s.diem[lopId]?.[t.id] !== undefined);
  const cuoi = tcd[tcd.length - 1];
  if (cuoi) {
    const d = s.diem[lopId][cuoi.id], k = diemTbKhoi(s, lop.khoi, cuoi.id);
    if (k !== null && d !== k) ds.push({ loai: d > k ? "tot" : "xau", chu: <>{cuoi.ten}: {d > k ? "hơn" : "kém"} bình quân khối <b>{so(Math.abs(d - k))}</b> điểm.</> });
    const top = tcd.filter((t) => s.hangTuan[t.id][lopId] <= 3).length;
    const day = tcd.filter((t) => { const nn = Math.max(0, ...Object.values(s.hangTuan[t.id])); return nn > 3 && s.hangTuan[t.id][lopId] > nn - 3; }).length;
    if (top) ds.push({ loai: "tot", chu: <>Top 3: <b>{top}/{tcd.length}</b> tuần.</> });
    if (day) ds.push({ loai: "xau", chu: <>Nhóm 3 cuối: <b>{day}/{tcd.length}</b> tuần.</> });
    const ba = tcd.slice(-3).map((t) => s.diem[lopId][t.id]);
    if (ba.length === 3 && ba[0] > ba[1] && ba[1] > ba[2]) ds.push({ loai: "xau", chu: <>Giảm 3 tuần liền ({ba.map(so).join(" → ")}).</> });
    if (ba.length === 3 && ba[0] < ba[1] && ba[1] < ba[2]) ds.push({ loai: "tot", chu: <>Tăng 3 tuần liền ({ba.map(so).join(" → ")}).</> });
  }
  const loi = s.loiLop[lopId] ?? [];
  if (loi[0]) ds.push({ loai: "xau", chu: <>Lỗi nhiều nhất: <b>{loi[0].ten}</b> ({loi[0].so} lượt){loi[1] ? `, ${loi[1].ten} (${loi[1].so})` : ""}.</> });
  const hs = s.hsLop[lopId] ?? [];
  const lap = hs.filter((h) => h.xau >= 2);
  if (lap.length) ds.push({ loai: "xau", chu: <>Vi phạm ≥2 lần: {lap.slice(0, 6).map((h) => `${h.hoTen} (${h.xau})`).join(", ")}{lap.length > 6 ? ` +${lap.length - 6}` : ""}.</> });
  const tot = [...hs].filter((h) => h.tot >= 2).sort((a, b) => b.tot - a.tot);
  if (tot.length) ds.push({ loai: "tot", chu: <>Đáng khen: {tot.slice(0, 5).map((h) => `${h.hoTen} (${h.tot})`).join(", ")}.</> });
  return ds;
}

export function KhoiToanTruong({ s }: { s: SoLieuTongQuan }) {
  const tenLop = (id: string) => s.lop.find((l) => l.id === id)?.ten ?? "";
  const cuoi = s.tuan[s.tuan.length - 1];
  const coDiemCuoi = cuoi ? Object.keys(s.hangTuan[cuoi.id] ?? {}).length : 0;
  const coHang = s.tong.filter((d) => d.hang !== null);
  const dau = coHang.filter((d) => d.hang === 1).map((d) => tenLop(d.lopId));
  const viPham = Object.values(s.demLop).reduce((a, d) => a + d.viPham + d.hocKem, 0);
  const viecTot = Object.values(s.demLop).reduce((a, d) => a + d.viecTot + d.hocTot, 0);
  const khoi = [...new Set(s.lop.map((l) => l.khoi))].filter((k): k is number => k !== null).sort();
  return (
    <section className="space-y-3">
      <TheGon tieuDe="Số liệu chính" tom={`${cuoi?.ten ?? "Tuần"}: ${coDiemCuoi}/${s.lop.length} lớp có điểm · ${s.tuanChuaChot} tuần chưa chốt · ${viPham} vi phạm`}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <O nhan={`Có điểm ${cuoi?.ten ?? ""}`} gt={`${coDiemCuoi}/${s.lop.length}`}
            mau={coDiemCuoi < s.lop.length ? "text-amber-700" : "text-green-700"} />
          <O nhan="Tuần chưa chốt" gt={s.tuanChuaChot} mau={s.tuanChuaChot ? "text-red-700" : "text-green-700"}
            phu={s.tuanChuaChot ? <Link className="text-doan underline" href="/nhap-diem">Chốt ngay</Link> : undefined} />
          <O nhan="Dẫn đầu" gt={dau.join(", ") || "—"}
            phu={coHang[0]?.tong != null ? `${so(coHang[0].tong)} điểm` : undefined} />
          <O nhan="Vi phạm" gt={viPham}
            phu={<>{viecTot} việc tốt{s.viPhamKyTruoc !== null && <> · <Doi nay={viPham} truoc={s.viPhamKyTruoc} xauKhiTang /></>}</>} />
        </div>
      </TheGon>
      <NhanDinh tieuDe="Điểm cần chú ý" ds={nhanDinhTruong(s)} />
      <div className="luoi-2">
        <TheXepHang mo tuanMacDinh={s.tuanChon} tuan={s.namTuan} lop={s.lop} diem={s.diemNam} />
          <BieuDoDuong tieuDe="Điểm bình quân theo khối"
            nhanX={nhanTuan(s)} nhanDayDu={nhanTuanDayDu(s)} donVi=" điểm"
            chuoi={khoi.map((k) => ({ ten: `Khối ${k}`, gt: s.tuan.map((t) => diemTbKhoi(s, k, t.id)) }))} />
          <BieuDoDuong demSo tieuDe="Việc tốt và vi phạm theo tuần" nhanX={nhanTuan(s)} nhanDayDu={nhanTuanDayDu(s)} donVi=" lượt"
            chuoi={[
              { ten: "Việc tốt, học tập tốt", mau: MAU.ngoc, gt: s.tuan.map((t) => (coSoTuan(s, t.id) ? s.demTuan[t.id]?.tot ?? 0 : null)) },
              { ten: "Vi phạm", mau: MAU.cam, gt: s.tuan.map((t) => (coSoTuan(s, t.id) ? s.demTuan[t.id]?.xau ?? 0 : null)) },
            ]} />
        <BieuDoTron tieuDe="Lỗi vi phạm nhiều nhất" ds={s.loiTruong} />
      </div>
      <BangNhiet s={s} />
    </section>
  );
}

/** Một dòng "Tuần n: x điểm, hạng h · a vi phạm · b việc tốt" (hạng dense trong toàn trường). */
function dongTuanLop(s: SoLieuTongQuan, lopId: string, tuanId: string, nhan: string): string | null {
  const d = s.diemNam[lopId]?.[tuanId];
  // Tuần chưa có điểm và chưa có ghi nhận: không hiện dòng trống "— điểm, hạng —".
  if (d === undefined && !s.demLopTuan[lopId]?.[tuanId]) return null;
  const cacDiem = [...new Set(s.lop.map((l) => s.diemNam[l.id]?.[tuanId]).filter((x): x is number => x !== undefined))].sort((a, b) => b - a);
  const hang = d !== undefined ? cacDiem.indexOf(d) + 1 : null;
  const dem = s.demLopTuan[lopId]?.[tuanId] ?? { tot: 0, xau: 0 };
  return `${nhan}: ${d !== undefined ? so(d) : "—"} điểm, hạng ${hang ?? "—"} · ${dem.xau} vi phạm · ${dem.tot} việc tốt`;
}

export function KhoiLop({ s, lopId, vaiTro, coDo }: { s: SoLieuTongQuan; lopId: string; vaiTro: string; coDo?: React.ReactNode }) {
  const lop = s.lop.find((l) => l.id === lopId);
  if (!lop) return null;
  // Tuần đang xem (hoặc tuần mới nhất của kỳ) và tuần liền trước.
  const iTuan = s.namTuan.findIndex((t) => t.id === (s.tuanChon ?? s.tuan[s.tuan.length - 1]?.id));
  const tuanXem = iTuan >= 0 ? s.namTuan[iTuan] : null, tuanTruoc = iTuan > 0 ? s.namTuan[iTuan - 1] : null;
  const coDiem = s.tuan.filter((t) => s.diem[lopId]?.[t.id] !== undefined);
  const cuoi = coDiem[coDiem.length - 1], truoc = coDiem[coDiem.length - 2];
  const dNay = cuoi ? s.diem[lopId][cuoi.id] : null, dTruoc = truoc ? s.diem[lopId][truoc.id] : null;
  const hNay = cuoi ? s.hangTuan[cuoi.id][lopId] : null, hTruoc = truoc ? s.hangTuan[truoc.id][lopId] : null;
  const tong = s.tong.find((d) => d.lopId === lopId);
  const soLopCoHang = s.tong.filter((d) => d.hang !== null).length;
  const dem = s.demLop[lopId] ?? { viPham: 0, viecTot: 0, hocTot: 0, hocKem: 0 };
  const hs = s.hsLop[lopId] ?? [];
  return (
    <section className="space-y-3">
      <TheGon tieuDe={<>Lớp {lop.ten} <span className="font-normal text-slate-500">· {vaiTro}</span></>}
        luon={<>
          {coDo}
          {tuanXem && dongTuanLop(s, lopId, tuanXem.id, tuanXem.ten) && <span className="block">{dongTuanLop(s, lopId, tuanXem.id, tuanXem.ten)}</span>}
          {tuanTruoc && dongTuanLop(s, lopId, tuanTruoc.id, "Tuần trước") && <span className="block text-slate-500">{dongTuanLop(s, lopId, tuanTruoc.id, "Tuần trước")}</span>}
        </>}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <O nhan={cuoi ? `Điểm ${cuoi.ten}` : "Điểm tuần gần nhất"} gt={dNay !== null ? so(dNay) : "—"} phu={<Doi nay={dNay} truoc={dTruoc} />} />
          <O nhan={cuoi ? `Hạng ${cuoi.ten}` : "Hạng tuần"} gt={hNay ?? "—"} phu={<Doi nay={hNay} truoc={hTruoc} hangTot />} />
          <O nhan={`Hạng ${s.tieuDeKy}`} gt={tong?.hang ? `${tong.hang}/${soLopCoHang}` : "—"} phu={tong?.tong != null ? `${so(tong.tong)} điểm · ${tong.soTuan} tuần` : undefined} />
          <O nhan="Vi phạm / việc tốt" gt={<><span className="text-red-700">{dem.viPham + dem.hocKem}</span> / <span className="text-green-700">{dem.viecTot + dem.hocTot}</span></>}
            phu={`Nền nếp ${dem.viPham} · học tập ${dem.hocKem}`} />
        </div>
      </TheGon>
      <NhanDinh tieuDe="Nhận định nhanh" ds={nhanDinhLop(s, lopId)} />
      <div className="luoi-2">
        <BieuDoDuong tieuDe="Điểm của lớp"
          nhanX={nhanTuan(s)} nhanDayDu={nhanTuanDayDu(s)} donVi=" điểm"
          chuoi={[
            { ten: `Lớp ${lop.ten}`, mau: MAU.cam, gt: s.tuan.map((t) => s.diem[lopId]?.[t.id] ?? null) },
            { ten: `Bình quân khối ${lop.khoi ?? ""}`.trim(), mau: MAU.xanh, gt: s.tuan.map((t) => diemTbKhoi(s, lop.khoi, t.id)) },
            { ten: "Bình quân trường", mau: MAU.xam, net: true, gt: s.tuan.map((t) => diemTbKhoi(s, null, t.id)) },
          ]} />
        <BieuDoDuong tieuDe="Thứ hạng của lớp" phu="Hạng 1 ở trên cùng." daoTruc
          nhanX={nhanTuan(s)} nhanDayDu={nhanTuanDayDu(s)}
          chuoi={[{ ten: "Hạng", mau: MAU.cam, gt: s.tuan.map((t) => s.hangTuan[t.id]?.[lopId] ?? null) }]} />
        <TheXepHang tuanMacDinh={s.tuanChon} tuan={s.namTuan} lop={s.lop} diem={s.diemNam} lopNoiBat={[lopId]} />
        <BieuDoTron tieuDe="Lỗi vi phạm của lớp" ds={s.loiLop[lopId] ?? []} />
      </div>
      {hs.length > 0 && (
        <TheGon tieuDe="Học sinh được ghi nhận"
          tom={`${hs.length} em · ${hs.filter((h) => h.xau > 0).length} vi phạm · ${hs.filter((h) => h.tot > 0).length} việc tốt`}>
          <ul className="-mx-4 divide-y divide-slate-100 text-sm">
            {hs.slice(0, 20).map((h, i) => (
              <li key={i} className="flex items-start gap-3 px-4 py-2">
                <span className="min-w-0 flex-1"><b>{h.hoTen}</b><span className="block text-xs text-slate-500">{h.chiTiet}</span></span>
                {h.xau > 0 && <span className="huy-hieu shrink-0 bg-red-100 text-red-800">{h.xau} vi phạm</span>}
                {h.tot > 0 && <span className="huy-hieu shrink-0 bg-green-100 text-green-800">{h.tot} tốt</span>}
              </li>
            ))}
          </ul>
          {hs.length > 20 && <p className="text-xs text-slate-500">… và {hs.length - 20} học sinh khác.</p>}
        </TheGon>
      )}
    </section>
  );
}

export function KhoiQuanTri({ q }: { q: NonNullable<Awaited<ReturnType<typeof soLieuQuanTri>>> }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-bold">Quản trị tài khoản</h2>
      <TheGon tieuDe="Số liệu chính" tom={`${q.tong} tài khoản · ${q.nguoi7Ngay} người dùng 7 ngày · ${q.chuaDoi} chưa đổi mật khẩu`}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <O nhan="Tài khoản" gt={q.tong} phu={q.khoa ? `${q.khoa} đang khóa` : undefined} />
          <O nhan="Dùng 7 ngày qua" gt={q.nguoi7Ngay} />
          <O nhan="Chưa đổi mật khẩu" gt={q.chuaDoi} mau={q.chuaDoi ? "text-amber-700" : ""}
            phu={<Link className="text-doan underline" href="/quan-tri/tai-khoan">Xem danh sách</Link>} />
          <O nhan="Nhiệm vụ sắp hết hạn" gt={q.nvSapHet} mau={q.nvSapHet ? "text-amber-700" : ""}
            phu={<Link className="text-doan underline" href="/to-chuc-doan">Tổ chức Đoàn</Link>} />
        </div>
      </TheGon>
      <BieuDoDuong demSo tieuDe="Người đăng nhập (14 ngày)" donVi=" người"
        nhanX={q.dangNhap.map((d) => ngayVN(d.ngay).slice(0, 5))} chuoi={[{ ten: "Người đăng nhập", gt: q.dangNhap.map((d) => d.n) }]} />
    </section>
  );
}

export function KhoiCoDo({ c }: { c: SoLieuCoDo }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">Ghi nhận của tôi</h2>
      <TheGon tieuDe="Số liệu chính" tom={`${c.tuanNay?.ten ?? "Tuần này"}: ${c.tuanNay?.luot ?? 0} lượt, ${c.tuanNay?.soNgay ?? 0} ngày · cả năm ${c.tong} lượt`}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <O nhan={c.tuanNay ? `${c.tuanNay.ten}` : "Tuần này"} gt={`${c.tuanNay?.luot ?? 0} lượt`}
            phu={c.tuanNay?.lop.length ? `Lớp ${c.tuanNay.lop.join(", ")}` : undefined} mau={c.tuanNay?.luot ? "text-green-700" : "text-amber-700"} />
          <O nhan="Số ngày đã ghi" gt={`${c.tuanNay?.soNgay ?? 0} ngày`} />
          <O nhan="Cả năm học" gt={`${c.tong} lượt`} phu={<><span className="text-green-700">{c.tot} tốt</span> · <span className="text-red-700">{c.xau} vi phạm</span></>} />
          <O nhan="Đã chấm" gt={`${c.lop.length} lớp`} phu={c.lop.slice(0, 4).map((l) => `${l.ten} (${l.so})`).join(", ")} />
        </div>
      </TheGon>
      {c.tong === 0 ? <p className="text-sm italic text-slate-500">Chưa có lượt ghi nhận nào.</p> : <div className="luoi-2">
        <BieuDoDuong demSo tieuDe="Lượt ghi nhận theo tuần" donVi=" lượt"
          nhanX={c.tuan.map((t) => `T${t.soTuan}`)} nhanDayDu={c.tuan.map((t) => `${t.ten} (${ngayVN(t.tuNgay)})`)}
          chuoi={[
            { ten: "Việc tốt, học tập tốt", mau: MAU.ngoc, gt: c.tuan.map((t) => c.theoTuan[t.id].tot) },
            { ten: "Vi phạm", mau: MAU.cam, gt: c.tuan.map((t) => c.theoTuan[t.id].xau) },
          ]} />
        <BieuDoTron tieuDe="Mục ghi nhận nhiều nhất" ds={c.muc} />
      </div>}
    </section>
  );
}
