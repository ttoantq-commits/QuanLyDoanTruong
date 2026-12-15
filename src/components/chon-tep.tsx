"use client";
// Chọn ảnh / file đính kèm. Ảnh được nén ngay trên máy (cạnh dài ≤ 1600px, JPEG) trước khi gửi; mỗi tệp tối đa 3 MB.
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/bieu-tuong";

const TOI_DA = 3 * 1024 * 1024;
const CANH_DAI = 1600;
const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

async function nenAnh(f: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return f;
  const anh = await createImageBitmap(f);
  const tl = Math.min(1, CANH_DAI / Math.max(anh.width, anh.height));
  const cv = document.createElement("canvas");
  cv.width = Math.round(anh.width * tl); cv.height = Math.round(anh.height * tl);
  const g = cv.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
  g.drawImage(anh, 0, 0, cv.width, cv.height);
  for (const q of [0.82, 0.7, 0.55]) {
    const b = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/jpeg", q));
    if (b && (b.size <= TOI_DA || q === 0.55)) {
      if (b.size >= f.size && f.size <= TOI_DA) return f; // ảnh gốc đã nhỏ hơn
      return new File([b], f.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
    }
  }
  return f;
}

const LOAI = [
  { ten: "Hình ảnh", icon: "anh", accept: "image/*" },
  { ten: "Chụp ảnh", icon: "may-anh", accept: "image/*", capture: "environment" },
  { ten: "Tệp (PDF, Word, Excel…)", icon: "tep", accept: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip" },
] as const;

/** Nút "+" (đặt trong ô nhập tin): mở menu Hình ảnh / Chụp ảnh / Tệp. Danh sách tệp đã chọn hiện ở `DsTep` qua sự kiện. */
export function ChonTep() {
  const o = useRef<HTMLInputElement>(null);
  const [mo, setMo] = useState(false);
  const [ds, setDs] = useState<{ ten: string; co: number; goc: number }[]>([]);
  const [loi, setLoi] = useState("");
  const [dangNen, setDangNen] = useState(false);
  useEffect(() => {
    const form = o.current?.form;
    if (!form) return;
    const xoa = () => { setDs([]); setLoi(""); };
    form.addEventListener("reset", xoa);
    return () => form.removeEventListener("reset", xoa);
  }, []);
  useEffect(() => {
    if (!mo) return;
    const dong = () => setMo(false);
    const t = setTimeout(() => document.addEventListener("click", dong), 0);
    return () => { clearTimeout(t); document.removeEventListener("click", dong); };
  }, [mo]);
  const chon = (l: (typeof LOAI)[number]) => {
    const input = o.current!;
    input.accept = l.accept;
    if ("capture" in l) input.setAttribute("capture", l.capture); else input.removeAttribute("capture");
    setMo(false);
    input.click();
  };
  const doi = async () => {
    const input = o.current!;
    const goc = Array.from(input.files ?? []).slice(0, 5);
    setLoi(""); setDangNen(true);
    const dt = new DataTransfer();
    const thongTin: typeof ds = [];
    const loiTep: string[] = [];
    for (const f of goc) {
      const n = await nenAnh(f).catch(() => f);
      if (n.size > TOI_DA) { loiTep.push(`"${f.name}" ${kb(n.size)} vượt 3 MB`); continue; }
      dt.items.add(n);
      thongTin.push({ ten: n.name, co: n.size, goc: f.size });
    }
    input.files = dt.files;
    setDs(thongTin); setDangNen(false);
    if (loiTep.length) setLoi(`Bỏ qua: ${loiTep.join("; ")}. Hãy nén hoặc chia nhỏ tệp.`);
  };
  const boChon = () => { o.current!.value = ""; setDs([]); setLoi(""); };
  return (
    <>
      <div className="relative self-end">
        <button type="button" onClick={() => setMo(!mo)} aria-label="Đính kèm ảnh, tệp" aria-expanded={mo}
          className={`flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 ${mo ? "bg-slate-100 text-doan" : ""}`}>
          <Icon ten="cong" className="h-5 w-5" />
        </button>
        {mo && (
          <ul className="absolute bottom-11 right-0 z-20 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-lg">
            {LOAI.map((l) => (
              <li key={l.ten}>
                <button type="button" onClick={() => chon(l)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50">
                  <Icon ten={l.icon} className="h-5 w-5 text-doan" /> {l.ten}
                </button>
              </li>
            ))}
          </ul>
        )}
        <input ref={o} type="file" name="tep" multiple className="sr-only" onChange={doi} tabIndex={-1} />
      </div>
      {(dangNen || ds.length > 0 || loi) && (
        <div className="order-first w-full space-y-1 px-1 pt-1">
          {dangNen && <span className="text-xs text-slate-500">Đang nén ảnh…</span>}
          {ds.length > 0 && (
            <ul className="flex flex-wrap items-center gap-1 text-xs">
              {ds.map((x, i) => (
                <li key={i} className="rounded bg-slate-100 px-2 py-0.5">{x.ten} · {kb(x.co)}{x.co < x.goc ? ` (gốc ${kb(x.goc)})` : ""}</li>
              ))}
              <li><button type="button" onClick={boChon} className="px-1 text-slate-500 hover:text-red-700" aria-label="Bỏ tệp">✕</button></li>
            </ul>
          )}
          {loi && <p className="text-xs text-red-700">{loi}</p>}
        </div>
      )}
    </>
  );
}
