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
