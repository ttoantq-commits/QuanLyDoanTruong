// Thống kê thứ hạng từng tuần trong một kỳ (đợt / học kỳ / năm): thuần tính toán, không truy cập CSDL.
const lamTron = (x: number) => Math.round(x * 100) / 100;

export type ThuHangLop = { hang1: number; top3: number; cuoi: number; cuoi3: number; hangCao: number | null; hangThap: number | null };
/** Diễn biến từng tuần: điểm TB toàn trường, điểm cao nhất, thấp nhất (các lớp có điểm). */
export type DienBienTuan = { soTuan: number; ten: string; tb: number; cao: number; thap: number; soLop: number };

export const TEN_THU_HANG = { hang1: "Xếp thứ 1", top3: "Trong top 3", cuoi: "Xếp cuối", cuoi3: "Trong 3 vị trí cuối" } as const;
export type KhoaThuHang = keyof typeof TEN_THU_HANG;
/** Lớp có số tuần nhiều nhất cho từng loại (hạng 1, top 3, cuối, 3 cuối); bằng nhau thì liệt kê cả. */
export function noiBatThuHang(dong: { tenLop: string; thuHang: ThuHangLop }[]): { khoa: KhoaThuHang; ten: string; soTuan: number; lop: string[] }[] {
  return (Object.keys(TEN_THU_HANG) as KhoaThuHang[]).map((k) => {
    const max = Math.max(0, ...dong.map((d) => d.thuHang[k]));
    return { khoa: k, ten: TEN_THU_HANG[k], soTuan: max, lop: max ? dong.filter((d) => d.thuHang[k] === max).map((d) => d.tenLop) : [] };
  });
}

/** Tính thứ hạng từng tuần (xếp hạng dense trong tuần) cho mỗi lớp. "Cuối" chỉ tính khi tuần có ≥ 2 mức hạng; "3 vị trí cuối" khi có > 3 mức hạng. */
export function thongKeThuHang(diem: { tuan: string; lop: string; diem: number }[]): { lop: Map<string, ThuHangLop>; tuan: Map<string, { tb: number; cao: number; thap: number; soLop: number }> } {
  const theoTuan = new Map<string, { lop: string; diem: number }[]>();
  for (const x of diem) theoTuan.set(x.tuan, [...(theoTuan.get(x.tuan) ?? []), x]);
  const lop = new Map<string, ThuHangLop>();
  const tuan = new Map<string, { tb: number; cao: number; thap: number; soLop: number }>();
  for (const [t, ds] of theoTuan) {
    const muc = [...new Set(ds.map((x) => x.diem))].sort((a, b) => b - a);
    const h = ds.map((x) => muc.indexOf(x.diem) + 1);
    const max = Math.max(...h);
    ds.forEach((x, i) => {
      const r = h[i];
      const v = lop.get(x.lop) ?? { hang1: 0, top3: 0, cuoi: 0, cuoi3: 0, hangCao: null, hangThap: null };
      if (r === 1) v.hang1++;
      if (r <= 3) v.top3++;
      if (max > 1 && r === max) v.cuoi++;
      if (max > 3 && r > max - 3) v.cuoi3++;
      v.hangCao = v.hangCao === null ? r : Math.min(v.hangCao, r);
      v.hangThap = v.hangThap === null ? r : Math.max(v.hangThap, r);
      lop.set(x.lop, v);
    });
    const d = ds.map((x) => x.diem);
    tuan.set(t, { tb: lamTron(d.reduce((a, b) => a + b, 0) / d.length), cao: Math.max(...d), thap: Math.min(...d), soLop: d.length });
  }
  return { lop, tuan };
}

type LopHang = { tenLop: string; diem: string | null; hang: number | null };
/** 3 tập thể dẫn đầu và 3 tập thể xếp cuối (theo vị trí; bằng điểm với vị trí thứ 3 thì lấy cả). Nhóm cuối không trùng nhóm đầu. */
export function topVaCuoi<T extends LopHang>(dong: T[]): { top: T[]; cuoi: T[] } {
  const ds = dong.filter((d) => d.hang !== null && d.diem !== null).sort((a, b) => a.hang! - b.hang!);
  if (!ds.length) return { top: [], cuoi: [] };
  const hTop = ds[Math.min(2, ds.length - 1)].hang!;
  const top = ds.filter((d) => d.hang! <= hTop);
  const conLai = ds.filter((d) => d.hang! > hTop);
  if (!conLai.length) return { top, cuoi: [] };
  const hCuoi = conLai[Math.max(0, conLai.length - 3)].hang!;
  return { top, cuoi: conLai.filter((d) => d.hang! >= hCuoi) };
}
const dVN = (s: string) => String(Math.round(Number(s) * 100) / 100).replace(".", ",");
/** "10A1 (hạng 1, 98,5 điểm), 10A2 (hạng 2, 97 điểm)" */
/** "10A2 (111 điểm), 10A7 (105 điểm)" */
export const moTaDiem = (ds: LopHang[]) => ds.map((d) => `${d.tenLop} (${dVN(d.diem!)} điểm)`).join(", ");
export const moTaLop = (ds: LopHang[]) => ds.map((d) => `${d.tenLop} (hạng ${d.hang}, ${dVN(d.diem!)} điểm)`).join(", ");
/** "Lớp xếp thứ nhất: 10A1 (98,5 điểm); xếp thứ nhì: 10A2, 10A3 (90 điểm); xếp thứ ba: 11B1 (88 điểm)." — hạng 1, 2, 3 (đồng hạng ghi chung). */
export function baHangDau(dong: LopHang[]): string {
  const ten = ["nhất", "nhì", "ba"];
  const phan = [1, 2, 3].map((h) => {
    const ds = dong.filter((d) => d.hang === h && d.diem !== null);
    return ds.length ? `xếp thứ ${ten[h - 1]}: ${ds.map((d) => d.tenLop).join(", ")} (${dVN(ds[0].diem!)} điểm)` : "";
  }).filter(Boolean);
  return phan.length ? `Lớp ${phan.join("; ")}.` : "";
}
