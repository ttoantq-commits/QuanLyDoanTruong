"use client";
// Khung chat: danh sách tin (tự làm mới mỗi 8 giây), ô gửi tin ở dưới.
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdGuiTinNhan } from "@/app/actions/bao-cao";
import { gioVN } from "@/lib/dinh-dang";
import type { TinNhan } from "@/lib/services/tin-nhan";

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
      <div className="max-h-[60vh] space-y-2 overflow-y-auto rounded-lg bg-slate-50 p-3">
        {ds.map((m) => {
          const cuaToi = m.nguoiGuiId === toi;
          return (
            <div key={m.id} className={`flex ${cuaToi ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${cuaToi ? "bg-doan text-white" : "bg-white shadow-sm"}`}>
                {!cuaToi && <div className="text-xs font-semibold text-doan">{m.nguoiGui}{m.laQuanTri ? " · Quản trị" : ""}</div>}
                <div className="whitespace-pre-line break-words">{m.noiDung}</div>
                <div className={`mt-0.5 text-[10px] ${cuaToi ? "text-blue-100" : "text-slate-400"}`}>{gioVN(m.guiLuc)}</div>
              </div>
            </div>
          );
        })}
        {ds.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Chưa có tin nhắn.</p>}
        <div ref={cuoi} />
      </div>
      <FormHanhDong action={hdGuiTinNhan} xoaSauKhiXong className="flex items-end gap-2">
        {coDoId && <input type="hidden" name="coDoId" value={coDoId} />}
        <textarea name="noiDung" rows={2} className="o-nhap flex-1" required maxLength={2000} placeholder="Nhập tin nhắn…" />
        <NutGui>Gửi</NutGui>
      </FormHanhDong>
    </div>
  );
}
