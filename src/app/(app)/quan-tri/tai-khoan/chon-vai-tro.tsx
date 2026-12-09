"use client";
import { useState } from "react";
import { TEN_VAI_TRO, VAI_TRO } from "@/lib/vai-tro";

/** Chọn vai trò; khi chọn GVCN thì hiện thêm ô chọn lớp. */
export function ChonVaiTro({ lop, nhieu }: { lop: { id: string; ten: string }[]; nhieu: boolean }) {
  const [gvcn, setGvcn] = useState(false);
  return (
    <div className="space-y-3">
      {nhieu ? (
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {VAI_TRO.map((v) => (
            <label key={v} className="flex items-center gap-3 rounded-lg border border-slate-200 px-2 py-1.5 text-sm">
              <input type="checkbox" name="vaiTro" value={v} onChange={(e) => v === "GVCN" && setGvcn(e.target.checked)} />
              {TEN_VAI_TRO[v]}
            </label>
          ))}
        </div>
      ) : (
        <select name="vaiTro" className="o-nhap" required defaultValue="" onChange={(e) => setGvcn(e.target.value === "GVCN")}>
          <option value="" disabled>— Chọn vai trò —</option>
          {VAI_TRO.map((v) => <option key={v} value={v}>{TEN_VAI_TRO[v]}</option>)}
        </select>
      )}
      {gvcn && (
        lop.length === 0 ? (
          <p className="text-sm text-amber-700">Chưa có lớp trong năm học hiện tại nên chưa gán được GVCN.</p>
        ) : (
          <select name="lopId" className="o-nhap" required defaultValue="">
            <option value="" disabled>— Lớp chủ nhiệm —</option>
            {lop.map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
          </select>
        )
      )}
    </div>
  );
}
