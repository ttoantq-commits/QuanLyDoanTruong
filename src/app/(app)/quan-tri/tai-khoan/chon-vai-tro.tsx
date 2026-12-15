"use client";
import { useState } from "react";
import { TEN_VAI_TRO, VAI_TRO, VAI_TRO_CO_LOP, type VaiTro } from "@/lib/vai-tro";

/** Chọn vai trò; khi chọn GVCN hoặc Cán bộ lớp thì hiện thêm ô chọn lớp. */
export function ChonVaiTro({ lop, nhieu, lopMacDinh }: { lop: { id: string; ten: string }[]; nhieu: boolean; lopMacDinh?: string }) {
  const [chon, datChon] = useState<VaiTro[]>([]);
  const canLop = chon.some((v) => VAI_TRO_CO_LOP.includes(v));
  return (
    <div className="space-y-3">
      {nhieu ? (
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {VAI_TRO.map((v) => (
            <label key={v} className="flex items-center gap-3 rounded-lg border border-slate-200 px-2 py-1.5 text-sm">
              <input type="checkbox" name="vaiTro" value={v}
                onChange={(e) => datChon(e.target.checked ? [...chon, v] : chon.filter((x) => x !== v))} />
              {TEN_VAI_TRO[v]}
            </label>
          ))}
        </div>
      ) : (
        <select name="vaiTro" className="o-nhap" required defaultValue="" onChange={(e) => datChon([e.target.value as VaiTro])}>
          <option value="" disabled>— Chọn vai trò —</option>
          {VAI_TRO.map((v) => <option key={v} value={v}>{TEN_VAI_TRO[v]}</option>)}
        </select>
      )}
      {canLop && (
        lop.length === 0 ? (
          <p className="text-sm text-amber-700">Chưa có lớp trong năm học hiện tại nên chưa gán được vai trò theo lớp.</p>
        ) : (
          <select key={lopMacDinh ?? ""} name="lopId" className="o-nhap" required defaultValue={lopMacDinh ?? ""}>
            <option value="" disabled>— Lớp (chủ nhiệm / cán bộ lớp) —</option>
            {lop.map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
          </select>
        )
      )}
    </div>
  );
}
