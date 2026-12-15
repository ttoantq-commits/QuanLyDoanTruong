import type { ThieuTuan } from "@/lib/services/thieu-so-lieu";
import { Icon } from "@/components/bieu-tuong";

// Cảnh báo lớp còn thiếu điểm / báo cáo cờ đỏ, hiện trên trang báo cáo (chỉ quản trị thấy).
export function KhungThieu({ ds }: { ds: ThieuTuan[] }) {
  if (!ds.length) return null;
  const nDiem = ds.reduce((a, t) => a + t.chuaCoDiem.length, 0), nBc = ds.reduce((a, t) => a + t.chuaCoBaoCao.length, 0);
  const dv = ds.length > 1 ? "lượt lớp" : "lớp";
  return (
    <details className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 print:hidden">
      <summary className="cursor-pointer font-semibold">
        <Icon ten="canh-bao" /> Số liệu chưa đủ: {[nDiem && `${nDiem} ${dv} chưa có điểm`, nBc && `${nBc} ${dv} chưa có báo cáo cờ đỏ`].filter(Boolean).join(", ")} (bấm để xem)
      </summary>
      <ul className="mt-2 space-y-1">
        {ds.map((t) => (
          <li key={t.tuanId}>
            <b>{t.tenTuan}</b>
            {t.chuaCoDiem.length > 0 && <div className="ml-3">• Chưa có điểm ({t.chuaCoDiem.length}): {t.chuaCoDiem.join(", ")}</div>}
            {t.chuaCoBaoCao.length > 0 && <div className="ml-3">• Chưa có báo cáo cờ đỏ ({t.chuaCoBaoCao.length}): {t.chuaCoBaoCao.join(", ")}</div>}
          </li>
        ))}
      </ul>
    </details>
  );
}
