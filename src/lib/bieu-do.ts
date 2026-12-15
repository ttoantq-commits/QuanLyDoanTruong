// Màu và định dạng số dùng chung cho biểu đồ (dùng được cả ở máy chủ và trình duyệt).
export const MAU = { xanh: "#257de0", cam: "#f47230", ngoc: "#00b894", vang: "#f2a600", hong: "#ee7fac", tim: "#6a4ce2", xam: "#a3a3a3" };
export const so = (x: number) => (Math.round(x * 100) / 100).toLocaleString("vi-VN");

/** Màu xếp hạng: hạng 1/2/3 xanh lá đậm → nhạt; 3 hạng cuối đỏ, lớp cuối cùng đậm nhất. Dense rank; trùng thì ưu tiên nhóm đầu. */
export const MAU_DAU = ["#15803d", "#22c55e", "#86d9a3"], MAU_CUOI = ["#b91c1c", "#ef4444", "#f6a3a3"];
/** Nền ô bảng tương ứng (đậm → nhạt). */
export const NEN_DAU = ["bg-green-200", "bg-green-100", "bg-green-50"], NEN_CUOI = ["bg-red-200", "bg-red-100", "bg-red-50"];
export type MucHang = { nhom: "dau" | "cuoi"; muc: number };
export function mucHang(hang: number | null | undefined, hangCuoi: number): MucHang | null {
  if (hang == null || hangCuoi <= 3) return null;
  if (hang <= 3) return { nhom: "dau", muc: hang - 1 };
  if (hang >= hangCuoi - 2) return { nhom: "cuoi", muc: hangCuoi - hang };
  return null;
}
export const mauHang = (m: MucHang | null) => (m ? (m.nhom === "dau" ? MAU_DAU : MAU_CUOI)[m.muc] : null);
export const nenHang = (m: MucHang | null) => (m ? (m.nhom === "dau" ? NEN_DAU : NEN_CUOI)[m.muc] : "");
export const TEN_CUOI = ["Hạng cuối", "Áp chót", "Thứ 3 từ dưới"];
