"use client";
// Biểu đồ trang Tổng quan: SVG thuần, rê chuột hoặc chạm vào điểm / cột để xem số liệu.
import { useEffect, useRef, useState } from "react";
import { MAU, mauTheoHang, so } from "@/lib/bieu-do";
import { TheGon } from "@/components/the-gon";

const CHUOI_MAU = [MAU.xanh, MAU.cam, MAU.ngoc];
const LUOI = "#e5e5e5";
const CHU = "#191919";
const CHU_PHU = "#666666";
/** Đo chiều rộng khung để vẽ SVG đúng cỡ chữ thật (không bị thu nhỏ trên cột hẹp). */
function useRong(macDinh = 640): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [w, datW] = useState(macDinh);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => datW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function moc(a: number, b: number, soMoc = 4): number[] {
  if (a === b) { a -= 1; b += 1; }
  const tho = (b - a) / soMoc;
  const mu = 10 ** Math.floor(Math.log10(tho));
  const buoc = [1, 2, 2.5, 5, 10].map((k) => k * mu).find((k) => k >= tho) ?? tho;
  const ds: number[] = [];
  const cuoi = Math.ceil(b / buoc - 1e-9) * buoc;
  for (let x = Math.floor(a / buoc) * buoc; x <= cuoi + 1e-9; x += buoc) ds.push(Math.round(x * 1000) / 1000);
  return ds;
}

function Khung({ tieuDe, phu, tom, mo = true, children }: { tieuDe?: string; phu?: string; tom?: string; mo?: boolean; children: React.ReactNode }) {
  if (!tieuDe) return <div className="min-w-0 space-y-2">{phu && <div className="text-xs text-slate-500">{phu}</div>}{children}</div>;
  return (
    <TheGon tieuDe={tieuDe} tom={tom} mo={mo}>
      {phu && <div className="text-xs text-slate-500">{phu}</div>}
      {children}
    </TheGon>
  );
}

function ChuGiai({ ds }: { ds: { ten: string; mau: string; net?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
      {ds.map((d) => (
        <span key={d.ten} className="inline-flex items-center gap-1.5">
          {d.net ? <svg width="18" height="8" aria-hidden><line x1="0" x2="18" y1="4" y2="4" stroke={d.mau} strokeWidth="2" strokeDasharray="4 3" /></svg>
            : <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: d.mau }} />}
          {d.ten}
        </span>
      ))}
    </div>
  );
}

/** Tóm tắt một dòng: giá trị tuần cuối của từng chuỗi. */
function tomDuong(nhanX: string[], chuoi: Chuoi[], donVi: string) {
  const i = nhanX.length - 1;
  return `${nhanX[i]}: ${chuoi.filter((c) => !c.nen && c.gt[i] !== null).map((c) => `${c.ten} ${so(c.gt[i]!)}${donVi}`).join("; ")}`;
}

export type Chuoi = { ten: string; gt: (number | null)[]; mau?: string; net?: boolean; /** Đường nền xám mờ: không chú giải, không chấm, không hiện trong ô chi tiết. */ nen?: boolean };

/** Đường theo tuần (nhiều chuỗi). daoTruc: số nhỏ ở trên (dùng cho thứ hạng). */
export function BieuDoDuong({ tieuDe, phu, nhanX: nhanX0, chuoi: chuoi0, donVi = "", daoTruc, nhanDayDu: nhanDayDu0, demSo, mo, anChuGiai, dauKhung, caoLon }: {
  /** Biểu đồ cao hơn (nhiều đường). */ caoLon?: boolean;
  /** Không hiện chú giải (nhiều chuỗi, đã có cách nhận biết khác). */ anChuGiai?: boolean;
  /** Phần tử đặt ngay dưới tiêu đề (ví dụ ô chọn). */ dauKhung?: React.ReactNode;
  mo?: boolean; tieuDe: string; phu?: string; nhanX: string[]; chuoi: Chuoi[]; donVi?: string; daoTruc?: boolean; nhanDayDu?: string[];
  /** Số đếm (lượt, người): trục bắt đầu từ 0, mốc là số nguyên. */
  demSo?: boolean;
}) {
  const [chon, datChon] = useState<number | null>(null);
  const [ref, W] = useRong();
  // Bỏ chuỗi không có số liệu và các tuần đầu / cuối mà mọi chuỗi đều trống (tránh một chấm lẻ loi ở góc).
  const coSoLieu = chuoi0.filter((c) => c.gt.some((v) => v !== null));
  const coSo = (i: number) => coSoLieu.some((c) => c.gt[i] !== null);
  let dau = 0, cuoi = nhanX0.length - 1;
  while (dau <= cuoi && !coSo(dau)) dau++;
  while (cuoi >= dau && !coSo(cuoi)) cuoi--;
  const nhanX = nhanX0.slice(dau, cuoi + 1);
  const nhanDayDu = nhanDayDu0?.slice(dau, cuoi + 1);
  const chuoi = coSoLieu.map((c) => ({ ...c, gt: c.gt.slice(dau, cuoi + 1) }));
  const tatCa = chuoi.flatMap((c) => c.gt.filter((v): v is number => v !== null));
  if (!tatCa.length || nhanX.length === 0) return <Khung tieuDe={tieuDe} phu={phu} tom="Chưa có số liệu" mo={mo}><p className="text-sm italic text-slate-400">Chưa có số liệu.</p></Khung>;
  if (nhanX.length === 1) {
    // Mới có một tuần: hiện số thay cho đường.
    return (
      <Khung tieuDe={tieuDe} phu={phu} mo={mo} tom={`${nhanX[0]}: ${chuoi.map((c) => `${c.ten} ${so(c.gt[0]!)}${donVi}`).join("; ")}`}>
        <p className="text-xs text-slate-500">Số liệu {nhanDayDu?.[0] ?? nhanX[0]}.</p>
        <ul className="mt-2 max-w-2xl space-y-2 text-sm">
          {chuoi.map((c, ci) => {
            const v = c.gt[0], mau = c.mau ?? CHUOI_MAU[ci % CHUOI_MAU.length];
            const lonNhat = Math.max(...chuoi.map((x) => Math.abs(x.gt[0] ?? 0)), 1);
            return (
              <li key={c.ten} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 sm:grid-cols-[11rem_1fr_6rem]">
                <span className="truncate">{c.ten}</span>
                <span className={`h-3 rounded-full ${daoTruc ? "" : "bg-slate-100"}`}>
                  {v !== null && !daoTruc && <span className="block h-3 rounded-full" style={{ width: `${Math.max(2, (Math.abs(v) / lonNhat) * 100)}%`, background: mau }} />}
                </span>
                <b className="text-right tabular-nums">{v !== null ? `${so(v)}${donVi}` : "—"}</b>
              </li>
            );
          })}
        </ul>
      </Khung>
    );
  }
  const nho = Math.min(...tatCa), lon = Math.max(...tatCa);
  const dem = Math.max(1, (lon - nho) * 0.15, Math.abs(lon) * 0.05);
  const m = daoTruc ? moc(1, Math.max(2, ...tatCa)) : demSo ? moc(0, Math.max(4, ...tatCa)) : moc(nho - (lon - nho < 1 ? dem : 0), lon + (lon - nho < 1 ? dem : 0));
  const [lo, hi] = daoTruc ? [1, m[m.length - 1]] : [m[0], m[m.length - 1]];
  const trai = 44, phai = 12, tren = 12, duoi = 26, H = caoLon ? (W < 640 ? 340 : 480) : 220;
  const buoc = nhanX.length > 1 ? (W - trai - phai) / (nhanX.length - 1) : 0;
  const x = (i: number) => (nhanX.length > 1 ? trai + i * buoc : (W + trai) / 2);
  const y = (v: number) => {
    const t = (v - lo) / (hi - lo || 1);
    return daoTruc ? tren + t * (H - tren - duoi) : H - duoi - t * (H - tren - duoi);
  };
  const mau = (c: Chuoi, i: number) => c.mau ?? CHUOI_MAU[i % CHUOI_MAU.length];
  const thua = Math.ceil(nhanX.length / Math.max(3, Math.floor(W / 48)));
  const cot = Math.max(buoc, 8);
  return (
    <Khung tieuDe={tieuDe} phu={phu} mo={mo} tom={tomDuong(nhanX, chuoi, donVi)}>
      {dauKhung}
      {!anChuGiai && chuoi.filter((c) => !c.nen).length > 1 && <ChuGiai ds={chuoi.map((c, i) => ({ ten: c.ten, mau: mau(c, i), net: c.net, nen: c.nen })).filter((c) => !c.nen)} />}
      <div ref={ref} className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block touch-pan-y" role="img" aria-label={tieuDe} onPointerLeave={() => datChon(null)}>
          {(daoTruc ? [...new Set([1, ...m.filter((t) => t >= 1)])] : m).map((t) => (
            <g key={t}>
              <line x1={trai} x2={W - phai} y1={y(t)} y2={y(t)} stroke={LUOI} />
              <text x={trai - 6} y={y(t) + 4} fontSize={11} fill={CHU_PHU} textAnchor="end">{so(t)}</text>
            </g>
          ))}
          {nhanX.map((n, i) => ((i % thua === 0 && nhanX.length - 1 - i >= thua) || i === nhanX.length - 1) && (
            <text key={i} x={x(i)} y={H - 8} fontSize={11} fill={CHU_PHU} textAnchor="middle">{n}</text>
          ))}
          {chon !== null && <line x1={x(chon)} x2={x(chon)} y1={tren} y2={H - duoi} stroke={CHU_PHU} strokeWidth={1} />}
          {[...chuoi.map((c, ci) => ({ c, ci })).filter((x) => x.c.nen), ...chuoi.map((c, ci) => ({ c, ci })).filter((x) => !x.c.nen)].map(({ c, ci }) => {
            const doan: string[] = [];
            let dang = "";
            c.gt.forEach((v, i) => {
              if (v === null) { if (dang) doan.push(dang); dang = ""; return; }
              dang += `${dang ? "L" : "M"}${x(i)},${y(v)}`;
            });
            if (dang) doan.push(dang);
            return (
              <g key={c.ten}>
                {doan.map((d, k) => <path key={k} d={d} fill="none" stroke={c.nen ? "#d4d4d8" : mau(c, ci)} strokeWidth={c.nen ? 1.25 : 2} strokeDasharray={c.net ? "5 4" : undefined} strokeLinejoin="round" />)}
                {!c.net && !c.nen && c.gt.map((v, i) => v !== null && (
                  <circle key={i} cx={x(i)} cy={y(v)} r={chon === i ? 5 : 3.5} fill={mau(c, ci)} stroke="#fff" strokeWidth={2} />
                ))}
              </g>
            );
          })}
          {nhanX.map((_, i) => (
            <rect key={i} x={x(i) - cot / 2} y={0} width={cot} height={H} fill="transparent"
              onPointerEnter={() => datChon(i)} onClick={() => datChon(i)} />
          ))}
        </svg>
        {chon !== null && (
          <div className="pointer-events-none absolute top-0 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs shadow"
            style={{ left: `${Math.min(70, Math.max(0, (x(chon) / W) * 100 - 15))}%` }}>
            <div className="font-semibold">{nhanDayDu?.[chon] ?? nhanX[chon]}</div>
            {chuoi.map((c, ci) => ({ c, ci })).filter((x) => !x.c.nen).sort((a, b) => (chuoi.some((c) => c.nen) ? (b.c.gt[chon] ?? -1e9) - (a.c.gt[chon] ?? -1e9) : 0)).map(({ c, ci }) => (
              <div key={c.ten} className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: mau(c, ci) }} />
                {c.ten}: <b>{c.gt[chon] === null ? "—" : `${so(c.gt[chon]!)}${donVi}`}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </Khung>
  );
}

/** Cột ngang xếp hạng; nổi bật lớp của người xem. */
export function BieuDoCotNgang({ tieuDe, phu, ds, donVi = "", cham, mo }: {
  mo?: boolean; tieuDe?: string; phu?: string; ds: { nhan: string; gt: number; noiBat?: boolean; chuThich?: string; hang?: number | null }[]; donVi?: string;
  /** Biểu đồ chấm (trục không bắt đầu từ 0) cho tổng điểm sát nhau; mặc định là cột từ 0. */
  cham?: boolean;
}) {
  const [chon, datChon] = useState<number | null>(null);
  const [ref, W] = useRong();
  if (!ds.length) return <Khung tieuDe={tieuDe} phu={phu} tom="Chưa có số liệu" mo={mo}><p className="text-sm italic text-slate-400">Chưa có số liệu.</p></Khung>;
  const m = cham ? moc(Math.min(...ds.map((d) => d.gt)), Math.max(...ds.map((d) => d.gt))) : [];
  const min = cham ? m[0] : Math.min(0, ...ds.map((d) => d.gt)), max = cham ? m[m.length - 1] : Math.max(0, ...ds.map((d) => d.gt));
  const coHang = ds.some((d) => d.hang != null);
  const trai = coHang ? 128 : 52, phai = 72, hang = 22, tren = cham || coHang ? 20 : 4;
  const H = tren + ds.length * hang + 4;
  const x = (v: number) => trai + ((v - min) / (max - min || 1)) * (W - trai - phai);
  const coNoiBat = ds.some((d) => d.noiBat);
  const hangCuoi = Math.max(0, ...ds.map((d) => d.hang ?? 0));
  const mauHang = (d: { hang?: number | null }) => (coHang ? mauTheoHang(d.hang, hangCuoi) : null);
  const coNhom = coHang && hangCuoi >= 2;
  return (
    <Khung tieuDe={tieuDe} phu={phu} mo={mo} tom={`Cao nhất: ${ds[0].nhan} (${so(ds[0].gt)}${donVi})`}>
      {coNoiBat && <ChuGiai ds={[{ ten: "Lớp của bạn", mau: coNhom ? "#1d4ed8" : MAU.cam }]} />}
      <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block" role="img" aria-label={tieuDe} onPointerLeave={() => datChon(null)}>
        {cham && m.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={tren - 4} y2={H - 4} stroke={LUOI} />
            <text x={x(t)} y={tren - 8} fontSize={11} fill={CHU_PHU} textAnchor="middle">{so(t)}</text>
          </g>
        ))}
        {coHang && (
          <g fontSize={11} fill={CHU_PHU} fontWeight={700}>
            <text x={16} y={tren - 8} textAnchor="middle">STT</text>
            <text x={50} y={tren - 8} textAnchor="middle">Hạng</text>
            <text x={trai - 16} y={tren - 8} textAnchor="end">Lớp</text>
          </g>
        )}
        {!cham && min < 0 && <line x1={x(0)} x2={x(0)} y1={0} y2={H} stroke={CHU_PHU} />}
        {ds.map((d, i) => {
          const yy = tren + i * hang;
          const x0 = x(Math.min(0, d.gt)), x1 = x(Math.max(0, d.gt));
          const mh = mauHang(d);
          const mau = mh ?? (d.noiBat ? MAU.cam : MAU.xanh);
          return (
            <g key={d.nhan} onPointerEnter={() => datChon(i)} onClick={() => datChon(i)}>
              <rect x={0} y={yy} width={W} height={hang} fill={chon === i ? "#f1f5f9" : "transparent"} />
              {coHang && <text x={16} y={yy + hang / 2 + 4} fontSize={11} fill={CHU_PHU} textAnchor="middle">{i + 1}</text>}
              {d.hang != null && <text x={50} y={yy + hang / 2 + 4} fontSize={11} fill={mh ?? CHU_PHU} fontWeight={mh ? 700 : 400} textAnchor="middle">{d.hang}</text>}
              <text x={trai - (coHang ? 16 : 8)} y={yy + hang / 2 + 4} fontSize={12} fill={CHU} textAnchor="end" fontWeight={d.noiBat ? 700 : 400}>{d.nhan}</text>
              {cham ? (
                <>
                  <line x1={x(min)} x2={x(d.gt)} y1={yy + hang / 2} y2={yy + hang / 2} stroke={mh ? mh + "66" : d.noiBat ? "#fbd0b9" : "#cce3fd"} strokeWidth={2} />
                  <circle cx={x(d.gt)} cy={yy + hang / 2} r={d.noiBat && mh ? 6 : 5} fill={mau} stroke={d.noiBat && mh ? "#1d4ed8" : "#fff"} strokeWidth={d.noiBat && mh ? 3 : 2} />
                </>
              ) : <rect x={x0} y={yy + 4} width={Math.max(1, x1 - x0)} height={hang - 8} rx={4} fill={mau} />}
              <text x={(cham ? x(d.gt) : x1) + (cham ? 10 : 6)} y={yy + hang / 2 + 4} fontSize={11} fill={CHU_PHU}>
                {so(d.gt)}{donVi}{chon === i && d.chuThich ? ` · ${d.chuThich}` : ""}
              </text>
            </g>
          );
        })}
      </svg>
      </div>
    </Khung>
  );
}

/** Hình vành khuyên: tối đa 5 mục lớn nhất + "Khác". */
export function BieuDoTron({ tieuDe, phu, ds, donVi = " lượt", mo }: { mo?: boolean; tieuDe: string; phu?: string; ds: { ten: string; so: number }[]; donVi?: string }) {
  const [chon, datChon] = useState<number | null>(null);
  const tong = ds.reduce((a, d) => a + d.so, 0);
  if (!tong) return <Khung tieuDe={tieuDe} phu={phu} tom="Không có lượt nào" mo={mo}><p className="text-sm italic text-slate-400">Không có lượt nào.</p></Khung>;
  const dau = ds.slice(0, 5);
  const khac = ds.slice(5).reduce((a, d) => a + d.so, 0);
  const muc = [...dau.map((d, i) => ({ ...d, mau: [MAU.xanh, MAU.cam, MAU.ngoc, MAU.vang, MAU.hong][i] })), ...(khac ? [{ ten: "Khác", so: khac, mau: MAU.xam }] : [])];
  const R = 70, r = 44, cx = 80, cy = 80;
  let goc = -Math.PI / 2;
  const cung = muc.map((d) => {
    const g = (d.so / tong) * Math.PI * 2;
    const a0 = goc, a1 = goc + g;
    goc = a1;
    const lon = g > Math.PI ? 1 : 0;
    const p = (a: number, rr: number) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
    const d1 = g >= Math.PI * 2 - 1e-6
      ? `M${cx},${cy - R}A${R},${R} 0 1 1 ${cx - 0.01},${cy - R}L${cx - 0.01},${cy - r}A${r},${r} 0 1 0 ${cx},${cy - r}Z`
      : `M${p(a0, R)}A${R},${R} 0 ${lon} 1 ${p(a1, R)}L${p(a1, r)}A${r},${r} 0 ${lon} 0 ${p(a0, r)}Z`;
    return { ...d, d: d1 };
  });
  const dangChon = chon !== null ? cung[chon] : null;
  return (
    <Khung tieuDe={tieuDe} phu={phu} mo={mo} tom={`Nhiều nhất: ${cung[0].ten} (${cung[0].so}${donVi}, ${Math.round((cung[0].so / tong) * 100)}%)`}>
      <div className="flex flex-col items-center gap-4 min-[520px]:flex-row">
        <svg viewBox="0 0 160 160" className="h-40 w-40 shrink-0" role="img" aria-label={tieuDe} onPointerLeave={() => datChon(null)}>
          {cung.map((c, i) => (
            <path key={c.ten} d={c.d} fill={c.mau} stroke="#fff" strokeWidth={2} opacity={chon === null || chon === i ? 1 : 0.45}
              onPointerEnter={() => datChon(i)} onClick={() => datChon(i)} />
          ))}
          <text x={cx} y={cy - 2} textAnchor="middle" fontSize={20} fontWeight={700} fill={CHU}>{dangChon ? dangChon.so : tong}</text>
          <text x={cx} y={cy + 15} textAnchor="middle" fontSize={10} fill={CHU_PHU}>{dangChon ? `${Math.round((dangChon.so / tong) * 100)}%` : "tổng"}</text>
        </svg>
        <ul className="w-full min-w-0 flex-1 space-y-1.5 text-sm">
          {cung.map((c, i) => (
            <li key={c.ten} className={`flex items-start gap-2 ${chon === i ? "font-semibold" : ""}`} onPointerEnter={() => datChon(i)} onClick={() => datChon(i)}>
              <span className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.mau }} />
              <span className="min-w-0 flex-1">{c.ten}</span>
              <span className="shrink-0 tabular-nums text-slate-600">{c.so}{donVi} · {Math.round((c.so / tong) * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </Khung>
  );
}
