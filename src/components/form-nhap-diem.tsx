"use client";
// Biểu mẫu nhập điểm một lớp: nhập tổng hoặc theo tiêu chí (tự cộng), "không chấm" có lý do,
// điểm ngoài ngưỡng thì hỏi xác nhận lần 2 rồi gửi lại.
import { useActionState, useState, useRef } from "react";
import type { KetQua } from "@/lib/ket-qua";
import type { DongDiem } from "@/lib/services/cham-diem";
import { hdLuuDiem } from "@/app/actions/cham-diem";
import { guiKhongXoa } from "@/components/dung-form";

type TieuChi = { id: string; stt: number; ten: string; diem: string };
const xu = (s: string) => Math.round(Number(s.replace(",", ".")) * 100);
const vn = (v: number) => (v / 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 });

export function FormNhapDiem({ tuanId, dong, cheDoCham, tieuChi, diemGoc }: {
  tuanId: string; dong: DongDiem; cheDoCham: "NHAP_TONG" | "THEO_TIEU_CHI"; tieuChi: TieuChi[]; diemGoc: string;
}) {
  const [kq, guiDi, dangGui] = useActionState(hdLuuDiem, null as KetQua);
  const d = dong.diem;
  const [tinhTrang, setTinhTrang] = useState<string>(d?.tinhTrang ?? "CO_DIEM");
  const [soLan, setSoLan] = useState<Record<string, string>>(() => Object.fromEntries((d?.chiTiet ?? []).map((x) => [x.tieuChiId, String(x.soLan)])));
  const ref = useRef<HTMLFormElement>(null);
  const tong = xu(diemGoc) + tieuChi.reduce((s, t) => s + (Number(soLan[t.id]) || 0) * xu(t.diem), 0);

  function guiLai() {
    const f = new FormData(ref.current!);
    f.set("xacNhan", "1");
    guiDi(f);
  }
  return (
    <form ref={ref} onSubmit={guiKhongXoa(guiDi)} className="space-y-2">
      <fieldset disabled={dangGui} className="contents">
        <input type="hidden" name="tuanId" value={tuanId} />
        <input type="hidden" name="lopId" value={dong.lopId} />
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
          <div className="space-y-1">
            {tieuChi.length === 0 && <p className="text-sm text-amber-700">Chưa có tiêu chí. Đoàn trường cần nhập tiêu chí trước.</p>}
            {tieuChi.map((t) => (
              <div key={t.id} className="flex items-center gap-2 text-sm">
                <input name={`sl_${t.id}`} className="o-nhap w-16 py-1.5 text-center" inputMode="numeric" placeholder="0"
                  value={soLan[t.id] ?? ""} onChange={(e) => setSoLan({ ...soLan, [t.id]: e.target.value.replace(/\D/g, "").slice(0, 3) })} />
                <span className="flex-1">{t.stt}. {t.ten}</span>
                <span className={Number(t.diem) < 0 ? "text-red-700" : "text-green-700"}>{Number(t.diem) > 0 ? "+" : ""}{t.diem.replace(".", ",")}</span>
              </div>
            ))}
            <p className="text-sm">Điểm gốc {diemGoc.replace(".", ",")} → <b className="text-lg">{vn(tong)}</b> điểm</p>
          </div>
        )}
        <details className="text-sm" open={!!(d?.uuDiem || d?.hanChe)}>
          <summary className="cursor-pointer text-doan">Nhận xét (ưu điểm, hạn chế)</summary>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            <textarea name="uuDiem" rows={2} className="o-nhap" placeholder="Ưu điểm" maxLength={2000} defaultValue={d?.uuDiem ?? ""} />
            <textarea name="hanChe" rows={2} className="o-nhap" placeholder="Hạn chế" maxLength={2000} defaultValue={d?.hanChe ?? ""} />
          </div>
        </details>
        <button type="submit" className="nut-chinh w-full sm:w-auto">{dangGui ? "Đang lưu…" : "Lưu điểm"}</button>
      </fieldset>
      {kq?.canXacNhan && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
          <p className="font-medium text-amber-900">⚠ {kq.canXacNhan}</p>
          <button type="button" className="nut-nguy nut-nho mt-2" onClick={() => guiLai()} disabled={dangGui}>Đúng, vẫn lưu</button>
        </div>
      )}
      {kq?.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{kq.loi}</p>}
      {kq?.thongBao && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{kq.thongBao}</p>}
    </form>
  );
}
