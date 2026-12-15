"use client";

import { useEffect, useRef, useState } from "react";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdLuuChucVu } from "@/app/actions/giao-vien";

type CV = { ma: string; nhan: string; chiHs: boolean };
type Props = {
  chucVu: CV[];
  giaoVien: { id: string; hoTen: string; mon: string | null }[];
  lop: { id: string; ten: string }[];
  hocSinh: { id: string; lopId: string; hoTen: string }[];
  daCo: Record<string, string[]>; // "GV:id" | "HS:id" → chức vụ hiện có
};

function tenHienThi(ma: string, nhan: string, loai: "GV" | "HS", tenLop: string | null) {
  if (ma === "BI_THU_CD" || ma === "PHO_BI_THU_CD") return `${nhan} ${loai === "GV" ? "Giáo viên" : `lớp ${tenLop ?? "…"}`}`;
  if (ma === "LOP_TRUONG" || ma === "LOP_PHO") return `${nhan} lớp ${tenLop ?? "…"}`;
  return nhan;
}

/** Chọn giáo viên hoặc học sinh rồi tích chức vụ. Người đã có chức vụ thì các ô được tích sẵn. */
export function FormChucVu({ chucVu, giaoVien, lop, hocSinh, daCo }: Props) {
  const [loai, datLoai] = useState<"GV" | "HS">("HS");
  const [lopId, datLop] = useState("");
  const [nguoi, datNguoi] = useState("");
  const [chon, datChon] = useState<string[]>([]);
  const goc = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = goc.current?.closest("form");
    if (!f) return;
    const xoa = () => { datNguoi(""); datChon([]); };
    f.addEventListener("reset", xoa);
    return () => f.removeEventListener("reset", xoa);
  }, []);

  const chonNguoi = (id: string) => { datNguoi(id); datChon(id ? daCo[`${loai}:${id}`] ?? [] : []); };
  const tenLop = lop.find((l) => l.id === lopId)?.ten ?? null;
  const dsHs = hocSinh.filter((h) => h.lopId === lopId);
  const dsCv = chucVu.filter((c) => loai === "HS" || !c.chiHs);

  return (
    <div ref={goc} className="space-y-3">
      <input type="hidden" name="loai" value={loai} />
      <div className="flex gap-2">
        {(["HS", "GV"] as const).map((l) => (
          <button key={l} type="button" onClick={() => { datLoai(l); datNguoi(""); datChon([]); }}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${loai === l ? "border-doan bg-blue-50 text-doan" : "border-slate-300 text-slate-600"}`}>
            {l === "HS" ? "Học sinh" : "Giáo viên"}
          </button>
        ))}
      </div>
      {loai === "GV" ? (
        <div>
          <label className="nhan">Giáo viên</label>
          <select name="giaoVienId" className="o-nhap" required value={nguoi} onChange={(e) => chonNguoi(e.target.value)}>
            <option value="" disabled>{giaoVien.length ? "— Chọn giáo viên —" : "Chưa có giáo viên (thêm ở mục Giáo viên)"}</option>
            {giaoVien.map((g) => <option key={g.id} value={g.id}>{g.hoTen}{g.mon ? ` (${g.mon})` : ""}</option>)}
          </select>
        </div>
      ) : (
        <div className="grid grid-cols-[7rem_1fr] gap-3">
          <div>
            <label className="nhan">Lớp</label>
            <select className="o-nhap" value={lopId} onChange={(e) => { datLop(e.target.value); chonNguoi(""); }}>
              <option value="" disabled>—</option>
              {lop.map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
            </select>
          </div>
          <div>
            <label className="nhan">Học sinh</label>
            <select name="hocSinhId" className="o-nhap" required value={nguoi} onChange={(e) => chonNguoi(e.target.value)} disabled={!lopId}>
              <option value="" disabled>{!lopId ? "— Chọn lớp trước —" : dsHs.length ? "— Chọn học sinh —" : "Lớp chưa có danh sách"}</option>
              {dsHs.map((h) => <option key={h.id} value={h.id}>{h.hoTen}</option>)}
            </select>
          </div>
        </div>
      )}
      <fieldset className="m-0 border-0 p-0">
        <legend className="nhan">Chức vụ (có thể tích nhiều)</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {dsCv.map((c) => (
            <label key={c.ma} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <input type="checkbox" name="chucVu" value={c.ma} checked={chon.includes(c.ma)}
                onChange={(e) => datChon(e.target.checked ? [...chon, c.ma] : chon.filter((x) => x !== c.ma))} />
              {tenHienThi(c.ma, c.nhan, loai, tenLop)}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

export function KhungChucVu(props: Props) {
  return (
    <FormHanhDong action={hdLuuChucVu} xoaSauKhiXong className="space-y-3">
      <FormChucVu {...props} />
      <NutGui>Lưu chức vụ</NutGui>
      <p className="text-xs text-slate-500">Bỏ tích hết rồi lưu để xóa người khỏi danh sách.</p>
    </FormHanhDong>
  );
}
