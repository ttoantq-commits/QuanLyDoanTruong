"use client";
// Cờ đỏ ghi lỗi / việc tốt: chọn học sinh (hoặc cả lớp) → chọn mục trong barem → Ghi nhận.
import { useActionState, useEffect, useRef, useState } from "react";
import { congNgayVN, thuVN } from "@/lib/dinh-dang";
import type { KetQua } from "@/lib/ket-qua";
import { hdGhiNhan } from "@/app/actions/cham-diem";
import { guiKhongXoa } from "@/components/dung-form";

type TieuChi = { id: string; phan: "NEN_NEP" | "HOC_TAP"; stt: number; ten: string; diem: string };
const vn = (s: string) => s.replace(".", ",");

export function FormGhiNhan({ tuanId, lopId, hocSinh, tieuChi, tuNgay, denNgay, homNay }: {
  tuanId: string; lopId: string; hocSinh: { id: string; stt: number | null; hoTen: string }[]; tieuChi: TieuChi[];
  tuNgay: string; denNgay: string; homNay: string;
}) {
  const [kq, guiDi, dangGui] = useActionState(hdGhiNhan, null as KetQua);
  const [tc, setTc] = useState("");
  const coHocTap = tieuChi.some((t) => t.phan === "HOC_TAP");
  const [phan, setPhan] = useState<"NEN_NEP" | "HOC_TAP">("NEN_NEP");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (kq?.thongBao) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTc("");
      const g = ref.current?.elements.namedItem("ghiChu") as HTMLInputElement | null;
      if (g) g.value = "";
    }
  }, [kq]);
  const dsPhan = tieuChi.filter((t) => t.phan === phan);
  const loi = dsPhan.filter((t) => Number(t.diem) < 0);
  const tot = dsPhan.filter((t) => Number(t.diem) > 0);
  const nhanTru = phan === "HOC_TAP" ? "Điểm kém, vi phạm học tập (trừ điểm)" : "Lỗi vi phạm (trừ điểm)";
  const nhanCong = phan === "HOC_TAP" ? "Điểm cao, thành tích (cộng điểm)" : "Việc tốt (cộng điểm)";
  const ngayMacDinh = homNay >= tuNgay && homNay <= denNgay ? homNay : tuNgay;
  const chon = tieuChi.find((t) => t.id === tc);
  if (tieuChi.length === 0) return <p className="text-sm text-amber-700">Chưa có barem chấm. Đoàn trường cần nhập barem trước.</p>;
  return (
    <form ref={ref} onSubmit={guiKhongXoa(guiDi)} className="space-y-3 rounded-lg bg-slate-50 p-3">
      <input type="hidden" name="tuanId" value={tuanId} />
      <input type="hidden" name="lopId" value={lopId} />
      <fieldset disabled={dangGui} className="m-0 min-w-0 space-y-3 border-0 p-0">
        {coHocTap && (
          <div className="flex gap-2">
            {(["NEN_NEP", "HOC_TAP"] as const).map((x) => (
              <button key={x} type="button" onClick={() => { setPhan(x); setTc(""); }}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${phan === x ? "border-doan bg-blue-50 text-doan" : "border-slate-300 bg-white text-slate-600"}`}>
                {x === "NEN_NEP" ? "Nền nếp" : "Học tập"}
              </button>
            ))}
          </div>
        )}
        <div>
          <label className="nhan">Học sinh</label>
          {hocSinh.length > 0 ? (
            <select name="hocSinhId" className="o-nhap" defaultValue="">
              <option value="">— Cả lớp —</option>
              {hocSinh.map((h) => <option key={h.id} value={h.id}>{h.hoTen}</option>)}
            </select>
          ) : (
            <>
              <input type="hidden" name="hocSinhId" value="" />
              <input name="tenHocSinh" className="o-nhap" maxLength={100} placeholder="Gõ họ tên (để trống = cả lớp)" />
              <p className="mt-1 text-xs text-amber-700">Lớp này chưa có danh sách học sinh. Quản trị nhập ở Cấu hình › Học sinh để chọn tên nhanh.</p>
            </>
          )}
        </div>
        <div>
          <label className="nhan">{phan === "HOC_TAP" ? "Nội dung học tập" : "Lỗi / việc tốt"}</label>
          <select name="tieuChiId" className="o-nhap" required value={tc} onChange={(e) => setTc(e.target.value)}>
            <option value="" disabled>— Chọn trong barem —</option>
            {loi.length > 0 && <optgroup label={nhanTru}>{loi.map((t) => <option key={t.id} value={t.id}>{t.ten} ({vn(t.diem)})</option>)}</optgroup>}
            {tot.length > 0 && <optgroup label={nhanCong}>{tot.map((t) => <option key={t.id} value={t.id}>{t.ten} (+{vn(t.diem)})</option>)}</optgroup>}
          </select>
        </div>
        <div className="grid grid-cols-[9.5rem_1fr] gap-3">
          <div><label className="nhan">Ngày</label>
            <select name="ngay" className="o-nhap px-2" defaultValue={ngayMacDinh}>
              {Array.from({ length: 7 }, (_, i) => congNgayVN(tuNgay, i)).filter((n) => n <= denNgay).map((n) => <option key={n} value={n}>{thuVN(n)} {n.slice(8, 10)}/{n.slice(5, 7)}</option>)}
            </select></div>
          <div><label className="nhan">Ghi chú</label><input name="ghiChu" className="o-nhap" maxLength={500} placeholder="Không bắt buộc" /></div>
        </div>
        <button type="submit" className={`w-full ${chon && Number(chon.diem) > 0 ? "nut-chinh" : "nut-nguy"}`}>
          {dangGui ? "Đang ghi…" : chon ? `Ghi nhận ${Number(chon.diem) > 0 ? "+" : ""}${vn(chon.diem)} điểm` : "Ghi nhận"}
        </button>
      </fieldset>
      {kq?.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{kq.loi}</p>}
      {kq?.thongBao && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{kq.thongBao}</p>}
    </form>
  );
}
