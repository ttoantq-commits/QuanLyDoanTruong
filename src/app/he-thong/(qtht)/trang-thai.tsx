export const TEN_TRANG_THAI_TRUONG = { HOAT_DONG: "Hoạt động", TAM_KHOA: "Tạm khóa", NGUNG_HOAT_DONG: "Ngừng hoạt động" } as const;

export function TrangThaiTruong({ tt }: { tt: keyof typeof TEN_TRANG_THAI_TRUONG }) {
  const mau = tt === "HOAT_DONG" ? "bg-green-100 text-green-800" : tt === "TAM_KHOA" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-700";
  return <span className={`huy-hieu ${mau}`}>{TEN_TRANG_THAI_TRUONG[tt]}</span>;
}
