// Dòng tóm tắt dưới bảng xếp hạng: 3 lớp xếp đầu và 3 lớp xếp cuối.
import { moTaLop, topVaCuoi } from "@/lib/services/thu-hang";

export function TopCuoi({ dong, className = "" }: { dong: { tenLop: string; diem: string | null; hang: number | null }[]; className?: string }) {
  const { top, cuoi } = topVaCuoi(dong);
  if (!top.length) return null;
  return (
    <div className={className}>
      <p>- <b>Ba lớp xếp đầu:</b> {moTaLop(top)}.</p>
      {cuoi.length > 0 && <p>- <b>Ba lớp xếp cuối:</b> {moTaLop(cuoi)}.</p>}
    </div>
  );
}
