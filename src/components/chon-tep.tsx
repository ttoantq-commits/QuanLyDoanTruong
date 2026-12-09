"use client";
// Chọn ảnh / file đính kèm. Ảnh được nén ngay trên máy (cạnh dài ≤ 1600px, JPEG) trước khi gửi; mỗi tệp tối đa 3 MB.
import { useEffect, useRef, useState } from "react";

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

export function ChonTep() {
  const o = useRef<HTMLInputElement>(null);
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
  return (
    <div className="space-y-1">
      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="m21 12-8.6 8.6a6 6 0 0 1-8.5-8.5l8.6-8.6a4 4 0 0 1 5.7 5.7l-8.6 8.6a2 2 0 0 1-2.8-2.8l7.9-7.9" /></svg>
        Ảnh / tệp
        <input ref={o} type="file" name="tep" multiple className="sr-only" onChange={doi}
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip" />
      </label>
      {dangNen && <span className="ml-2 text-xs text-slate-500">Đang nén ảnh…</span>}
      {ds.length > 0 && (
        <ul className="flex flex-wrap gap-1 text-xs">
          {ds.map((x, i) => (
            <li key={i} className="rounded bg-slate-100 px-2 py-0.5">{x.ten} · {kb(x.co)}{x.co < x.goc ? ` (gốc ${kb(x.goc)})` : ""}</li>
          ))}
        </ul>
      )}
      {loi && <p className="text-xs text-red-700">{loi}</p>}
    </div>
  );
}
