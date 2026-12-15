"use client";
import { MUC_CO_CHU } from "@/lib/co-chu";
// Đổi cỡ chữ toàn trang (A− / A+), ghi nhớ trong trình duyệt. Đổi font-size của <html> nên mọi kích thước rem co giãn theo.

function apDung(phanTram: number) {
  let s = document.getElementById("co-chu");
  if (!s) { s = document.createElement("style"); s.id = "co-chu"; document.head.appendChild(s); }
  s.textContent = `html{font-size:${phanTram}%}`;
}

export function CoChu() {
  // Mức hiện tại đọc từ <html> lúc bấm (không cần state, tránh lệch khi render trên máy chủ).
  const hienTai = () => {
    const k = MUC_CO_CHU.indexOf(Number(localStorage.getItem("co-chu")) || 100);
    return k < 0 ? 1 : k;
  };
  const doi = (buoc: number | "goc") => {
    const n = buoc === "goc" ? 1 : Math.max(0, Math.min(MUC_CO_CHU.length - 1, hienTai() + buoc));
    apDung(MUC_CO_CHU[n]);
    try { localStorage.setItem("co-chu", String(MUC_CO_CHU[n])); } catch { /* trình duyệt chặn lưu */ }
  };
  const nut = "flex h-8 min-w-9 items-center justify-center rounded-lg border border-slate-300 px-2 font-semibold hover:bg-slate-50";
  return (
    <div className="flex items-center gap-2 px-3 py-2 text-[15px] font-medium">
      <span className="mr-auto">Cỡ chữ</span>
      <button type="button" className={`${nut} text-[13px]`} onClick={() => doi(-1)} aria-label="Giảm cỡ chữ">A−</button>
      <button type="button" className={`${nut} text-[13px]`} onClick={() => doi("goc")} aria-label="Cỡ chữ mặc định" title="Mặc định">A</button>
      <button type="button" className={`${nut} text-[17px]`} onClick={() => doi(1)} aria-label="Tăng cỡ chữ">A+</button>
    </div>
  );
}
