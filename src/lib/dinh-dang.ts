/** "2026-09-07" -> "07/09/2026" */
export function ngayVN(s: string | null | undefined): string {
  if (!s) return "";
  const [y, m, d] = s.split("-");
  return `${d}/${m}/${y}`;
}
/** "97.5" -> "97,5" (hiển thị dấu phẩy thập phân kiểu Việt Nam) */
export function diemVN(s: string | null | undefined): string {
  return s == null ? "" : s.replace(".", ",");
}

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function homNayVN(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

const THU = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
/** "2026-09-07" -> "Thứ 2" */
export function thuVN(s: string): string {
  return THU[new Date(s + "T00:00:00Z").getUTCDay()];
}
/** "2026-09-07" -> "Thứ 2, 07/09/2026" */
export function ngayThuVN(s: string): string {
  return `${thuVN(s)}, ${ngayVN(s)}`;
}
/** Khoảng tuần: "Thứ 2 07/09/2026 – Chủ nhật 13/09/2026" */
export function tuanVN(tu: string, den: string): string {
  return `${thuVN(tu)} ${ngayVN(tu)} – ${thuVN(den)} ${ngayVN(den)}`;
}
/** Thời điểm (Date hoặc chuỗi ISO) -> "dd/mm/yyyy HH:mm" giờ Việt Nam */
export function gioVN(t: Date | string): string {
  const d = new Date(new Date(t).getTime() + 7 * 3600_000).toISOString();
  return `${ngayVN(d.slice(0, 10))} ${d.slice(11, 16)}`;
}
/** Cộng số ngày vào chuỗi YYYY-MM-DD */
export function congNgayVN(s: string, n: number): string {
  return new Date(Date.parse(s + "T00:00:00Z") + n * 86400_000).toISOString().slice(0, 10);
}

const soSanhVN = new Intl.Collator("vi", { sensitivity: "base", numeric: true });

/** So sánh họ tên kiểu Việt Nam: theo Tên (chữ cuối), rồi Họ đệm. */
export function soSanhHoTen(a: string, b: string): number {
  const tach = (s: string) => {
    const t = s.trim().split(/\s+/);
    return [t[t.length - 1] ?? "", t.slice(0, -1).join(" ")];
  };
  const [ta, ha] = tach(a), [tb, hb] = tach(b);
  return soSanhVN.compare(ta, tb) || soSanhVN.compare(ha, hb);
}

/** Sắp xếp danh sách theo họ tên kiểu Việt Nam (giữ nhóm theo khóa nếu có). */
export function xepTheoTen<T>(ds: T[], hoTen: (x: T) => string, nhom?: (x: T) => string): T[] {
  return [...ds].sort((a, b) => (nhom ? soSanhVN.compare(nhom(a), nhom(b)) : 0) || soSanhHoTen(hoTen(a), hoTen(b)));
}
