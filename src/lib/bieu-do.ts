// Màu và định dạng số dùng chung cho biểu đồ (dùng được cả ở máy chủ và trình duyệt).
export const MAU = { xanh: "#257de0", cam: "#f47230", ngoc: "#00b894", vang: "#f2a600", hong: "#ee7fac", tim: "#6a4ce2", xam: "#a3a3a3" };
export const so = (x: number) => (Math.round(x * 100) / 100).toLocaleString("vi-VN");

/** Dải màu xếp hạng liền mạch: hạng 1 xanh lá đậm → giữa vàng (hòa xanh + đỏ) → hạng cuối đỏ đậm. */
export const DAI_HANG = ["#006837", "#1a9850", "#66bd63", "#a6d96a", "#e3c934", "#fdae61", "#f46d43", "#d73027", "#a50026"];
function tron(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, k) => Math.round(v + (y[k] - v) * t).toString(16).padStart(2, "0")).join("");
}
/** Màu theo vị trí hạng (dense rank) trong khoảng 1..hangCuoi. */
export function mauTheoHang(hang: number | null | undefined, hangCuoi: number): string | null {
  if (hang == null || hangCuoi < 2) return null;
  const t = (Math.min(Math.max(hang, 1), hangCuoi) - 1) / (hangCuoi - 1) * (DAI_HANG.length - 1);
  const k = Math.min(Math.floor(t), DAI_HANG.length - 2);
  return tron(DAI_HANG[k], DAI_HANG[k + 1], t - k);
}
export const DAI_CSS = `linear-gradient(to right, ${DAI_HANG.join(", ")})`;
