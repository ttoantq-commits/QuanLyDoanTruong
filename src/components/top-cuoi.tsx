// Dòng tóm tắt dưới bảng xếp hạng: 3 tập thể dẫn đầu và 3 tập thể xếp cuối.
import { moTaLop, topVaCuoi } from "@/lib/services/thu-hang";

export function TopCuoi({ dong, className = "" }: { dong: { tenLop: string; diem: string | null; hang: number | null }[]; className?: string }) {
  const { top, cuoi } = topVaCuoi(dong);
  if (!top.length) return null;
  return (
    <div className={className}>
      <p>- <b>Ba tập thể dẫn đầu (top 3):</b> {moTaLop(top)}.</p>
      {cuoi.length > 0 && <p>- <b>Ba tập thể xếp cuối:</b> {moTaLop(cuoi)}.</p>}
    </div>
  );
}
