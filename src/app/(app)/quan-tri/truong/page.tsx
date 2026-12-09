import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { layThongTinTruong } from "@/lib/services/thong-tin-truong";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdLuuThongTinTruong } from "@/app/actions/thong-tin-truong";

export const metadata: Metadata = { title: "Thông tin trường" };

function O({ ten, nhan, gt, bb, goiY, sua }: { ten: string; nhan: string; gt: string; bb?: boolean; goiY?: string; sua: boolean }) {
  return (
    <div><label className="nhan" htmlFor={ten}>{nhan}</label>
      <input id={ten} name={ten} className="o-nhap" defaultValue={gt} required={bb} readOnly={!sua} maxLength={200} placeholder={goiY} /></div>
  );
}

export default async function TrangThongTinTruong() {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "QUAN_TRI_TRUONG", "PHU_TRACH", "DOAN_TRUONG", "BGH")) return <p className="the text-sm">Bạn không có quyền xem trang này.</p>;
  const t = await layThongTinTruong(p);
  const sua = coVaiTro(p, "QUAN_TRI_TRUONG");
  return (
    <div className="space-y-4">
      <section className="the">
        <h1 className="text-lg font-bold">Thông tin trường</h1>
        <p className="text-sm text-slate-500">Mã trường: <b>{t.ma}</b> (dùng khi đăng nhập){t.email && <> · Email người đăng ký: {t.email}</>}</p>
      </section>
      <FormHanhDong action={hdLuuThongTinTruong} className="the space-y-3">
        <O sua={sua} ten="tenTruong" nhan="Tên trường" gt={t.tenTruong} bb />
        <O sua={sua} ten="diaDanh" nhan="Tỉnh/thành, địa danh" gt={t.diaDanh} goiY="Tuyên Quang" />
        <h2 className="pt-2 font-bold">Tổ chức Đoàn {p.namHoc ? `năm học ${p.namHoc.ten}` : ""}</h2>
        <O sua={sua} ten="tenDonVi" nhan="Tên đơn vị" gt={t.tenDonVi} bb goiY="Đoàn trường THPT Minh Quang" />
        <O sua={sua} ten="capTren" nhan="Cấp trên trực tiếp" gt={t.capTren} goiY="Huyện Đoàn …" />
        <O sua={sua} ten="biThu" nhan="Bí thư Đoàn trường" gt={t.biThu} />
        <O sua={sua} ten="hieuTruong" nhan="Hiệu trưởng" gt={t.hieuTruong} />
        {sua ? <NutGui>Lưu</NutGui> : <p className="text-xs text-slate-500">Chỉ Quản trị trường sửa được.</p>}
      </FormHanhDong>
    </div>
  );
}
