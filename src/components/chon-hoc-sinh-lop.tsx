"use client";

import { useEffect, useRef, useState } from "react";

type Lop = { id: string; ten: string };
type HocSinh = { lopId: string; hoTen: string };

/** Chọn lớp rồi chọn học sinh trong danh sách lớp đó. Lớp chưa có danh sách thì cho gõ tên. */
export function ChonHocSinhLop({ lop, hocSinh, lopCoDinh, tenMacDinh }: {
  lop: Lop[]; hocSinh: HocSinh[]; lopCoDinh?: string; tenMacDinh?: string;
}) {
  const [lopId, datLop] = useState(lopCoDinh ?? "");
  const [goTay, datGoTay] = useState(false);
  const goc = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = goc.current?.closest("form");
    if (!f || lopCoDinh) return;
    const khiXoa = () => { datLop(""); datGoTay(false); };
    f.addEventListener("reset", khiXoa);
    return () => f.removeEventListener("reset", khiXoa);
  }, [lopCoDinh]);

  const ds = hocSinh.filter((h) => h.lopId === lopId);
  const coTenCu = !!tenMacDinh && !ds.some((h) => h.hoTen === tenMacDinh);
  const nhapTay = goTay || (lopId !== "" && ds.length === 0);

  return (
    <div ref={goc} className="contents">
      {!lopCoDinh && (
        <div>
          <label className="nhan">Lớp</label>
          <select name="lopId" className="o-nhap" required value={lopId} onChange={(e) => { datLop(e.target.value); datGoTay(false); }}>
            <option value="" disabled>—</option>
            {lop.map((l) => <option key={l.id} value={l.id}>{l.ten}</option>)}
          </select>
        </div>
      )}
      <div>
        {!lopCoDinh && <label className="nhan">Học sinh</label>}
        {nhapTay ? (
          <input name="hoTen" className="o-nhap" required maxLength={100} defaultValue={tenMacDinh}
            placeholder={ds.length === 0 && lopId ? "Lớp chưa có danh sách, gõ họ tên" : "Họ tên học sinh"} />
        ) : (
          <select key={lopId} name="hoTen" className="o-nhap" required defaultValue={tenMacDinh ?? ""} disabled={!lopId}>
            <option value="" disabled>{lopId ? "— Chọn học sinh —" : "— Chọn lớp trước —"}</option>
            {coTenCu && <option value={tenMacDinh}>{tenMacDinh}</option>}
            {ds.map((h, i) => <option key={i} value={h.hoTen}>{h.hoTen}</option>)}
          </select>
        )}
        {lopId && ds.length > 0 && (
          <button type="button" className="mt-1 text-xs text-doan" onClick={() => datGoTay(!goTay)}>
            {goTay ? "Chọn từ danh sách lớp" : "Không có trong danh sách? Gõ tên"}
          </button>
        )}
      </div>
    </div>
  );
}
