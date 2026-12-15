// Biểu đồ phân tích báo cáo đợt / học kỳ / năm học: SVG thuần (in được, không cần thư viện), di chuột vào điểm/thanh để xem số liệu.
import type { DienBienTuan, ThuHangLop } from "@/lib/services/thu-hang";

const XANH = "#257de0";
const CAM = "#f47230";
const XANH_NHAT = "#cce3fd";
const LUOI = "#e5e5e5";
const CHU = "#191919";
const CHU_PHU = "#666666";
const W = 640;
const so = (x: number) => (Math.round(x * 100) / 100).toLocaleString("vi-VN");

/** Chọn các mốc trục "đẹp" trong [a, b]. */
function moc(a: number, b: number, soMoc = 5): number[] {
  if (a === b) { a -= 1; b += 1; }
  const tho = (b - a) / soMoc;
  const mu = 10 ** Math.floor(Math.log10(tho));
  const buoc = [1, 2, 2.5, 5, 10].map((k) => k * mu).find((k) => k >= tho) ?? tho;
  const ds: number[] = [];
  const cuoi = Math.ceil(b / buoc - 1e-9) * buoc;
  for (let x = Math.floor(a / buoc) * buoc; x <= cuoi + 1e-9; x += buoc) ds.push(Math.round(x * 1000) / 1000);
  return ds;
}

function Khung({ tieuDe, phu, children }: { tieuDe: string; phu?: string; children: React.ReactNode }) {
  return (
    <figure className="my-3 break-inside-avoid">
      <figcaption className="mb-1"><b>{tieuDe}</b>{phu && <span className="block text-[11pt] italic">{phu}</span>}</figcaption>
      {children}
    </figure>
  );
}

/** 1. Tổng điểm từng lớp (biểu đồ chấm, sắp xếp theo điểm) + đường điểm TB toàn trường. */
export function BieuDoDiemLop({ dong }: { dong: { tenLop: string; diem: string | null; hang: number | null }[] }) {
  const ds = dong.filter((d) => d.diem !== null).map((d) => ({ ...d, v: Number(d.diem) })).sort((a, b) => b.v - a.v);
  if (ds.length < 2) return null;
  const tb = ds.reduce((s, d) => s + d.v, 0) / ds.length;
  const m = moc(Math.min(...ds.map((d) => d.v)), Math.max(...ds.map((d) => d.v)));
  const [lo, hi] = [m[0], m[m.length - 1]];
  const trai = 56, phai = 52, tren = 22, hang = 20;
  const H = tren + ds.length * hang + 8;
  const x = (v: number) => trai + ((v - lo) / (hi - lo || 1)) * (W - trai - phai);
  return (
    <Khung tieuDe="Biểu đồ 1. Tổng điểm thi đua của các lớp" phu={`Sắp xếp từ cao xuống thấp; đường đứt nét là tổng điểm bình quân một lớp (${so(tb)}).`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Tổng điểm các lớp" fontFamily="inherit">
        {m.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={tren - 4} y2={H - 8} stroke={LUOI} />
            <text x={x(t)} y={tren - 8} fontSize={11} fill={CHU_PHU} textAnchor="middle">{so(t)}</text>
          </g>
        ))}
        <line x1={x(tb)} x2={x(tb)} y1={tren - 4} y2={H - 8} stroke={CHU_PHU} strokeDasharray="4 3" />
        {ds.map((d, i) => {
          const y = tren + i * hang + hang / 2;
          return (
            <g key={d.tenLop}>
              <title>{`Lớp ${d.tenLop}: ${so(d.v)} điểm · hạng ${d.hang}`}</title>
              <rect x={0} y={y - hang / 2} width={W} height={hang} fill="transparent" />
              <text x={trai - 8} y={y + 4} fontSize={12} fill={CHU} textAnchor="end">{d.tenLop}</text>
              <line x1={x(lo)} x2={x(d.v)} y1={y} y2={y} stroke={XANH_NHAT} strokeWidth={2} />
              <circle cx={x(d.v)} cy={y} r={5} fill={XANH} stroke="#fff" strokeWidth={2} />
              <text x={x(d.v) + 9} y={y + 4} fontSize={11} fill={CHU_PHU}>{so(d.v)}</text>
            </g>
          );
        })}
      </svg>
    </Khung>
  );
}

/** 2. Số tuần trong top 3 (phải) và trong 3 vị trí cuối (trái) của từng lớp. */
export function BieuDoTopCuoi({ dong }: { dong: { tenLop: string; thuHang: ThuHangLop }[] }) {
  const ds = dong.filter((d) => d.thuHang.top3 || d.thuHang.cuoi3)
    .sort((a, b) => (b.thuHang.top3 - b.thuHang.cuoi3) - (a.thuHang.top3 - a.thuHang.cuoi3) || b.thuHang.top3 - a.thuHang.top3);
  if (!ds.length) return null;
  const max = Math.max(1, ...ds.map((d) => Math.max(d.thuHang.top3, d.thuHang.cuoi3)));
  const trai = 60, giua = trai + (W - trai) / 2, nua = (W - trai) / 2 - 28, tren = 30, hang = 20;
  const H = tren + ds.length * hang + 8;
  const r = (n: number) => (n / max) * nua;
  return (
    <Khung tieuDe="Biểu đồ 2. Số tuần lọt top 3 và số tuần thuộc 3 vị trí cuối" phu="Mỗi thanh là số tuần; lớp càng ở trên càng ổn định ở nhóm đầu.">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Số tuần top 3 và 3 vị trí cuối theo lớp" fontFamily="inherit">
        <g fontSize={11} fill={CHU_PHU}>
          <rect x={giua - 100} y={4} width={10} height={10} rx={2} fill={CAM} /><text x={giua - 86} y={13}>3 vị trí cuối</text>
          <rect x={giua + 10} y={4} width={10} height={10} rx={2} fill={XANH} /><text x={giua + 24} y={13}>Top 3</text>
        </g>
        <line x1={giua} x2={giua} y1={tren - 4} y2={H - 6} stroke={CHU_PHU} />
        {ds.map((d, i) => {
          const y = tren + i * hang;
          const { top3, cuoi3 } = d.thuHang;
          return (
            <g key={d.tenLop}>
              <title>{`Lớp ${d.tenLop}: ${top3} tuần top 3 · ${cuoi3} tuần trong 3 vị trí cuối`}</title>
              <rect x={0} y={y} width={W} height={hang} fill="transparent" />
              <text x={trai - 8} y={y + hang / 2 + 4} fontSize={12} fill={CHU} textAnchor="end">{d.tenLop}</text>
              {cuoi3 > 0 && <>
                <rect x={giua - r(cuoi3)} y={y + 3} width={Math.max(r(cuoi3) - 1, 2)} height={hang - 6} rx={3} fill={CAM} />
                <text x={giua - r(cuoi3) - 4} y={y + hang / 2 + 4} fontSize={11} fill={CHU_PHU} textAnchor="end">{cuoi3}</text>
              </>}
              {top3 > 0 && <>
                <rect x={giua + 1} y={y + 3} width={Math.max(r(top3) - 1, 2)} height={hang - 6} rx={3} fill={XANH} />
                <text x={giua + r(top3) + 4} y={y + hang / 2 + 4} fontSize={11} fill={CHU_PHU}>{top3}</text>
              </>}
            </g>
          );
        })}
      </svg>
    </Khung>
  );
}

/** 3. Diễn biến điểm TB toàn trường qua các tuần, dải nhạt = khoảng từ lớp thấp nhất đến cao nhất. */
export function BieuDoDienBien({ ds }: { ds: DienBienTuan[] }) {
  if (ds.length < 2) return null;
  const m = moc(Math.min(...ds.map((d) => d.thap)), Math.max(...ds.map((d) => d.cao)), 4);
  const [lo, hi] = [m[0], m[m.length - 1]];
  const trai = 44, phai = 16, tren = 12, H = 230, duoi = 28;
  const x = (i: number) => trai + (i / (ds.length - 1)) * (W - trai - phai);
  const y = (v: number) => tren + (1 - (v - lo) / (hi - lo || 1)) * (H - tren - duoi);
  const buocNhan = Math.ceil(ds.length / 14);
  const dai = [...ds.map((d, i) => `${x(i)},${y(d.cao)}`), ...ds.map((d, i) => `${x(i)},${y(d.thap)}`).reverse()].join(" ");
  return (
    <Khung tieuDe="Biểu đồ 3. Diễn biến điểm thi đua bình quân qua các tuần" phu="Đường: điểm TB toàn trường; dải nhạt: từ lớp thấp nhất đến lớp cao nhất trong tuần.">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Diễn biến điểm TB toàn trường theo tuần" fontFamily="inherit">
        {m.map((t) => (
          <g key={t}>
            <line x1={trai} x2={W - phai} y1={y(t)} y2={y(t)} stroke={LUOI} />
            <text x={trai - 6} y={y(t) + 4} fontSize={11} fill={CHU_PHU} textAnchor="end">{so(t)}</text>
          </g>
        ))}
        <polygon points={dai} fill={XANH_NHAT} opacity={0.7} />
        <polyline points={ds.map((d, i) => `${x(i)},${y(d.tb)}`).join(" ")} fill="none" stroke={XANH} strokeWidth={2} strokeLinejoin="round" />
        {ds.map((d, i) => (
          <g key={d.soTuan}>
            <title>{`${d.ten}: TB ${so(d.tb)} · cao nhất ${so(d.cao)} · thấp nhất ${so(d.thap)} (${d.soLop} lớp)`}</title>
            <rect x={x(i) - 10} y={tren} width={20} height={H - tren - duoi} fill="transparent" />
            <circle cx={x(i)} cy={y(d.tb)} r={4} fill={XANH} stroke="#fff" strokeWidth={2} />
            {i % buocNhan === 0 && <text x={x(i)} y={H - 10} fontSize={11} fill={CHU_PHU} textAnchor="middle">T{d.soTuan}</text>}
          </g>
        ))}
      </svg>
    </Khung>
  );
}
