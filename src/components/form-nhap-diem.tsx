"use client";
// Biểu mẫu điểm một lớp: nhập tổng điểm, hoặc (chấm theo tiêu chí) xác nhận điểm tự tính; "không chấm" có lý do,
// điểm ngoài ngưỡng thì hỏi xác nhận lần 2 rồi gửi lại.
import { useActionState, useState, useRef } from "react";
import type { KetQua } from "@/lib/ket-qua";
import type { DongDiem } from "@/lib/services/cham-diem";
import { hdLuuDiem } from "@/app/actions/cham-diem";
import { guiKhongXoa } from "@/components/dung-form";
import { Icon } from "@/components/bieu-tuong";


export function FormNhapDiem({ tuanId, dong, cheDoCham, diemGoc }: {
  tuanId: string; dong: DongDiem; cheDoCham: "NHAP_TONG" | "THEO_TIEU_CHI"; diemGoc: string;
}) {
  const [kq, guiDi, dangGui] = useActionState(hdLuuDiem, null as KetQua);
  const d = dong.diem;
  const [tinhTrang, setTinhTrang] = useState<string>(d?.tinhTrang ?? "CO_DIEM");
  const ref = useRef<HTMLFormElement>(null);

  function guiLai() {
    const f = new FormData(ref.current!);
    f.set("xacNhan", "1");
    guiDi(f);
  }
  return (
    <form ref={ref} onSubmit={guiKhongXoa(guiDi)} className="space-y-3">
      <fieldset disabled={dangGui} className="m-0 min-w-0 space-y-3 border-0 p-0 lg:grid lg:grid-cols-[minmax(14rem,22rem)_minmax(0,1fr)_auto] lg:items-start lg:gap-4 lg:space-y-0">
        <input type="hidden" name="tuanId" value={tuanId} />
        <input type="hidden" name="lopId" value={dong.lopId} />
        <div className="space-y-3">
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-1"><input type="radio" name="tinhTrang" value="CO_DIEM" checked={tinhTrang === "CO_DIEM"} onChange={() => setTinhTrang("CO_DIEM")} /> Có điểm</label>
          <label className="flex items-center gap-1"><input type="radio" name="tinhTrang" value="KHONG_CHAM" checked={tinhTrang === "KHONG_CHAM"} onChange={() => setTinhTrang("KHONG_CHAM")} /> Không chấm</label>
        </div>
        {tinhTrang === "KHONG_CHAM" ? (
          <div><label className="nhan">Lý do không chấm (bắt buộc)</label><input name="lyDo" className="o-nhap" required maxLength={500} defaultValue={d?.lyDo ?? ""} /></div>
        ) : cheDoCham === "NHAP_TONG" ? (
          <div className="max-w-[10rem]"><label className="nhan">Tổng điểm tuần</label>
            <input name="diem" className="o-nhap text-lg font-semibold" inputMode="decimal" required placeholder="VD 9,5" defaultValue={d?.diem ? d.diem.replace(".", ",") : ""} />
          </div>
        ) : (
          <p className="text-sm">
            {d?.diem ? <>Điểm hiện tại: <b className="text-lg">{d.diem.replace(".", ",")}</b> (tự tính từ các ghi nhận ở trên)</>
              : <>Chưa có ghi nhận nào. Bấm lưu để xác nhận lớp không có lỗi: <b>{diemGoc.replace(".", ",")}</b> điểm (điểm gốc).</>}
          </p>
        )}
        </div>
        <details className="text-sm" open={!!(d?.uuDiem || d?.hanChe)}>
          <summary className="cursor-pointer text-doan">Nhận xét (ưu điểm, hạn chế)</summary>
          <div className="mt-1 grid gap-3 sm:grid-cols-2">
            <textarea name="uuDiem" rows={2} className="o-nhap" placeholder="Ưu điểm" maxLength={2000} defaultValue={d?.uuDiem ?? ""} />
            <textarea name="hanChe" rows={2} className="o-nhap" placeholder="Hạn chế" maxLength={2000} defaultValue={d?.hanChe ?? ""} />
          </div>
        </details>
        <button type="submit" className="nut-chinh w-full sm:w-auto lg:self-end">{dangGui ? "Đang lưu…" : cheDoCham === "THEO_TIEU_CHI" ? "Lưu" : "Lưu điểm"}</button>
      </fieldset>
      {kq?.canXacNhan && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
          <p className="font-medium text-amber-900"><Icon ten="canh-bao" /> {kq.canXacNhan}</p>
          <button type="button" className="nut-nguy nut-nho mt-2" onClick={() => guiLai()} disabled={dangGui}>Đúng, vẫn lưu</button>
        </div>
      )}
      {kq?.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{kq.loi}</p>}
      {kq?.thongBao && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{kq.thongBao}</p>}
    </form>
  );
}
