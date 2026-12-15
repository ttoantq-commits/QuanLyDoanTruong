"use client";
// Khung chat: danh sách tin (tự làm mới mỗi 8 giây), ô gửi tin ở dưới.
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ChonTep } from "@/components/chon-tep";
import { hdGuiTinNhan } from "@/app/actions/bao-cao";
import { gioVN } from "@/lib/dinh-dang";
import type { TinNhan } from "@/lib/services/tin-nhan";
import { Icon } from "@/components/bieu-tuong";

export function KhungChat({ ds, toi, coDoId }: { ds: TinNhan[]; toi: string; coDoId?: string }) {
  const r = useRouter();
  const cuoi = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") r.refresh(); }, 8000);
    return () => clearInterval(t);
  }, [r]);
  useEffect(() => { cuoi.current?.scrollIntoView({ block: "end" }); }, [ds.length]);
  return (
    <div className="space-y-3">
      <div className="h-[calc(100dvh-17.5rem)] min-h-60 space-y-2 overflow-y-auto rounded-lg bg-slate-50 p-3">
        {ds.map((m) => {
          const cuaToi = m.nguoiGuiId === toi;
          return (
            <div key={m.id} className={`flex ${cuaToi ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${cuaToi ? "bg-doan text-white" : "bg-white shadow-sm"}`}>
                {!cuaToi && <div className="text-xs font-semibold text-doan">{m.nguoiGui}{m.laQuanTri ? " · Quản trị" : ""}</div>}
                {!(m.tep.length && (m.noiDung.startsWith("\u{1F4CE}") || m.noiDung.startsWith("Tệp đính kèm: "))) && <div className="whitespace-pre-line break-words">{m.noiDung}</div>}
                {m.tep.length > 0 && (
                  <div className="mt-1 space-y-1">
                    {m.tep.map((t) => t.loai.startsWith("image/") ? (
                      <a key={t.id} href={`/api/tep/${t.id}`} target="_blank" rel="noopener" className="block">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/tep/${t.id}`} alt={t.ten} loading="lazy" className="max-h-60 max-w-full rounded-lg" />
                      </a>
                    ) : (
                      <a key={t.id} href={`/api/tep/${t.id}`} className={`flex items-center gap-1 rounded-lg px-2 py-1 underline ${cuaToi ? "bg-white/15" : "bg-slate-100"}`}>
                        <Icon ten="kep" /> {t.ten} <span className="opacity-70">({t.kichThuoc >= 1048576 ? `${(t.kichThuoc / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(t.kichThuoc / 1024))} KB`})</span>
                      </a>
                    ))}
                  </div>
                )}
                <div className={`mt-0.5 text-[10px] ${cuaToi ? "text-blue-100" : "text-slate-400"}`}>{gioVN(m.guiLuc)}</div>
              </div>
            </div>
          );
        })}
        {ds.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Chưa có tin nhắn.</p>}
        <div ref={cuoi} />
      </div>
      <FormHanhDong action={hdGuiTinNhan} xoaSauKhiXong className="sticky bottom-0 z-10 -mx-4 border-t border-slate-200 bg-white px-4 py-2">
        {coDoId && <input type="hidden" name="coDoId" value={coDoId} />}
        <div className="flex items-end gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-end rounded-2xl border border-slate-300 bg-white pl-1 pr-2 focus-within:border-doan focus-within:ring-2 focus-within:ring-blue-100">
            <ChonTep />
            <textarea name="noiDung" rows={1} maxLength={2000} placeholder="Nhập tin nhắn…"
              className="max-h-40 min-h-9 min-w-0 flex-1 resize-none border-0 bg-transparent px-2 py-2 text-sm outline-none [field-sizing:content] focus:ring-0" />
          </div>
          <NutGui className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-doan text-white hover:opacity-90 disabled:opacity-50">
            <Icon ten="gui" className="h-5 w-5" /><span className="sr-only">Gửi</span>
          </NutGui>
        </div>
      </FormHanhDong>
    </div>
  );
}
