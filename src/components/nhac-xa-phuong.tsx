import Link from "next/link";

/** Nhắc khai báo xã/phường khi báo cáo đang phải ghi địa danh theo tỉnh. */
export function NhacXaPhuong({ ky, suaDuoc }: { ky: { diaDanh: string; coXaPhuong: boolean }; suaDuoc: boolean }) {
  if (ky.coXaPhuong) return null;
  return (
    <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 print:hidden">
      Chưa khai báo xã/phường nên báo cáo ghi “{ky.diaDanh || "Ngày"}, ngày…”.{" "}
      {suaDuoc ? <Link className="font-semibold underline" href="/quan-tri/truong">Khai báo xã/phường</Link> : "Quản trị trường cần khai báo ở Thiết đặt trường."}
    </p>
  );
}
