"use client";
import { useState } from "react";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { ONgay } from "@/components/o-ngay";
import { ChonTimKiem } from "@/components/chon-tim-kiem";
import { hdGiaoNhiemVu } from "@/app/actions/bao-cao";

export function FormGiaoNhiemVu({ nguoi }: { nguoi: { id: string; ten: string }[] }) {
  const [dt, setDt] = useState("CO_DO");
  return (
    <FormHanhDong action={hdGiaoNhiemVu} xoaSauKhiXong className="space-y-3">
      <textarea name="noiDung" rows={3} className="o-nhap" required maxLength={4000}
        placeholder={"Mỗi nhiệm vụ một hoặc nhiều dòng, ví dụ:\n- Nộp báo cáo tuần trước 17h thứ 6\n- Kiểm tra vệ sinh khu B"} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="nhan">Giao cho</span>
          <select name="doiTuong" className="o-nhap" value={dt} onChange={(e) => setDt(e.target.value)}>
            <option value="CO_DO">Tất cả cờ đỏ</option>
            <option value="GVCN">Tất cả GVCN</option>
            <option value="BGH">Ban giám hiệu</option>
            <option value="TAT_CA">Mọi người</option>
            <option value="NGUOI">Một người…</option>
          </select>
        </label>
        {dt === "NGUOI" && (
          <div className="block">
            <span className="nhan">Người nhận</span>
            <ChonTimKiem name="nguoiNhanId" ds={nguoi.map((x) => ({ value: x.id, label: x.ten }))} required />
          </div>
        )}
        <div className="block">
          <span className="nhan">Hạn hoàn thành (không bắt buộc)</span>
          <ONgay name="han" />
        </div>
      </div>
      <NutGui className="nut-chinh">Giao nhiệm vụ</NutGui>
    </FormHanhDong>
  );
}
