import type { Metadata } from "next";
import Link from "next/link";
import { batBuocQtht } from "@/lib/auth/phien-hien-tai";
import { danhSachTruong } from "@/lib/services/he-thong";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hanhDongTaoTruong } from "@/app/actions/he-thong";
import { TrangThaiTruong } from "./trang-thai";

export const metadata: Metadata = { title: "Danh sách trường" };

export default async function TrangQtht() {
  const p = await batBuocQtht();
  const ds = await danhSachTruong(p);
  return (
    <div className="space-y-5">
      <section className="the">
        <h1 className="mb-3 text-lg font-bold">Thêm trường</h1>
        <FormHanhDong action={hanhDongTaoTruong} xoaSauKhiXong className="grid gap-3 sm:grid-cols-[10rem_1fr_auto_auto] sm:items-end">
          <div>
            <label className="nhan">Mã trường</label>
            <input name="ma" className="o-nhap uppercase" required pattern="[A-Za-z0-9_\-]{2,30}" placeholder="VD: THPTMQ"
              title="Chữ không dấu, số, gạch; 2–30 ký tự" />
          </div>
          <div>
            <label className="nhan">Tên trường</label>
            <input name="ten" className="o-nhap" required maxLength={200} placeholder="VD: Trường THPT Minh Quang" />
          </div>
          <label className="flex items-center gap-3 pb-3 text-sm"><input type="checkbox" name="laGiaLap" value="1" /> Trường giả lập</label>
          <NutGui>Thêm</NutGui>
        </FormHanhDong>
        <p className="mt-2 text-xs text-slate-500">Mã trường dùng để đăng nhập, không phân biệt hoa thường. Trường giả lập dùng để kiểm tra cách ly dữ liệu.</p>
      </section>
      <section className="the overflow-x-auto p-0">
        <table className="bang">
          <thead><tr><th>Mã</th><th>Tên trường</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>
            {ds.map((t) => (
              <tr key={t.id}>
                <td className="font-mono">{t.ma}</td>
                <td>{t.ten}{t.laGiaLap && <span className="huy-hieu ml-2 bg-amber-100 text-amber-800">Giả lập</span>}</td>
                <td><TrangThaiTruong tt={t.trangThai} /></td>
                <td className="text-right"><Link className="nut-phu nut-nho" href={`/he-thong/truong/${t.id}`}>Quản lý</Link></td>
              </tr>
            ))}
            {ds.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-400">Chưa có trường nào</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
