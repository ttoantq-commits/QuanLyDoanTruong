"use client";
// Chọn một học sinh (theo lớp) hoặc một giáo viên trong danh sách của năm học. Không gõ tên tự do.
import { useState } from "react";
import { ChonTimKiem } from "@/components/chon-tim-kiem";

export type NguoiDeChon = { id: string; hoTen: string; cccd?: string | null; ghiChu: string | null; lopId: string | null; tenDangNhap: string | null };
export type LoaiChon = "HS" | "GV" | "KHAC";

export function ChonNguoi({ giaoVien, hocSinh, lop, coKhac, tenTruongLoai = "loai", onDoi }: {
  giaoVien: NguoiDeChon[]; hocSinh: NguoiDeChon[]; lop: { id: string; ten: string }[];
  coKhac?: boolean; tenTruongLoai?: string;
  onDoi?: (loai: LoaiChon, nguoi: NguoiDeChon | null) => void;
}) {
  const [loai, datLoai] = useState<LoaiChon>("HS");
  const [lopId, datLop] = useState("");
  const [nguoiId, datNguoiId] = useState("");
  const dsHs = hocSinh.filter((h) => h.lopId === lopId);
  const doiLoai = (l: LoaiChon) => { datLoai(l); datNguoiId(""); onDoi?.(l, null); };
  const chon = (id: string) => {
    datNguoiId(id);
    onDoi?.(loai, (loai === "GV" ? giaoVien : hocSinh).find((x) => x.id === id) ?? null);
  };
  const cacLoai: LoaiChon[] = coKhac ? ["HS", "GV", "KHAC"] : ["HS", "GV"];
  return (
    <div className="space-y-3">
      <input type="hidden" name={tenTruongLoai} value={loai} />
      <div className="flex gap-2">
        {cacLoai.map((l) => (
          <button key={l} type="button" onClick={() => doiLoai(l)}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${loai === l ? "border-doan bg-blue-50 text-doan" : "border-slate-300 text-slate-600"}`}>
            {l === "HS" ? "Học sinh" : l === "GV" ? "Giáo viên" : "Người khác"}
          </button>
        ))}
      </div>
      {loai === "GV" && (
        <div>
          <label className="nhan">Giáo viên</label>
          {giaoVien.length ? (
            <ChonTimKiem key="gv" name="giaoVienId" required giaTri={nguoiId} onChon={chon}
              ds={giaoVien.map((g) => ({ value: g.id, label: `${g.hoTen}${g.ghiChu ? ` (${g.ghiChu})` : ""}` }))} />
          ) : <p className="text-sm text-amber-700">Chưa có giáo viên (thêm ở Cấu hình › Giáo viên).</p>}
        </div>
      )}
      {loai === "HS" && (
        <div className="grid grid-cols-[7rem_1fr] gap-3">
          <div>
            <label className="nhan">Lớp</label>
            <select className="o-nhap" value={lopId} onChange={(e) => { datLop(e.target.value); datNguoiId(""); onDoi?.("HS", null); }}>
              <option value="" disabled>—</option>
              {lop.map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
            </select>
          </div>
          <div>
            <label className="nhan">Học sinh</label>
            {!lopId ? <select className="o-nhap" disabled><option>— Chọn lớp trước —</option></select>
              : dsHs.length ? (
                <ChonTimKiem key={lopId} name="hocSinhId" required giaTri={nguoiId} onChon={chon}
                  ds={dsHs.map((h) => ({ value: h.id, label: h.hoTen }))} />
              ) : <p className="py-2 text-sm text-amber-700">Lớp chưa có danh sách học sinh.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
