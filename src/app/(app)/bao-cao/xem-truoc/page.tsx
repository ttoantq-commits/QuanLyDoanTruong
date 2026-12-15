import { NhacXaPhuong } from "@/components/nhac-xa-phuong";
import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { baoCaoTuan } from "@/lib/services/bao-cao";
import { danhSachTuan } from "@/lib/services/nam-hoc";
import { tuanMacDinh } from "@/lib/services/cham-diem";
import { NutIn } from "@/components/nut-in";
import { BanBaoCaoTuan } from "@/components/ban-bao-cao-tuan";
import { thongTinKyBaoCao } from "@/lib/services/thong-tin-truong";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdGuiBaoCao } from "@/app/actions/bao-cao";

export const metadata: Metadata = { title: "Xem trước báo cáo tuần" };

export default async function XemTruocBaoCao({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const p = await batBuocDangNhap();
  if (!coVaiTro(p, "PHU_TRACH", "DOAN_TRUONG", "QUAN_TRI_TRUONG", "BGH", "GVCN")) return <p className="the text-sm">Bạn không có quyền xem báo cáo.</p>;
  if (!p.namHoc) return <p className="the text-sm">Chưa có năm học hiện tại.</p>;
  const ds = await danhSachTuan(p);
  if (!ds.length) return <p className="the text-sm">Chưa có tuần nào.</p>;
  const { tuan } = await searchParams;
  const chon = ds.find((t) => t.id === tuan) ?? tuanMacDinh(ds)!;
  const bc = await baoCaoTuan(p, chon.id);
  if (bc.chuaGui) return <p className="the text-sm">Đoàn trường chưa gửi báo cáo {bc.tuan.ten}. Khi báo cáo được gửi, bạn sẽ xem được báo cáo chung và chi tiết lớp chủ nhiệm tại đây.</p>;
  const ky = await thongTinKyBaoCao(p);

  return (
    <div className="space-y-4">
      <NhacXaPhuong ky={ky} suaDuoc={coVaiTro(p, "QUAN_TRI_TRUONG")} />
      <div className="the flex flex-wrap items-center gap-2 print:hidden">
        <span className="mr-auto text-sm font-semibold">Xem trước báo cáo · {bc.tuan.ten}</span>
        <Link className="nut-phu" href={`/bao-cao?tuan=${chon.id}`}>← Quay lại chỉnh sửa</Link>
        <a className="nut-phu" href={`/api/bao-cao-tuan?tuan=${chon.id}`}>Tải Excel</a>
        <NutIn />
        {bc.laQuanTri && !bc.daGui && (
          <FormHanhDong action={hdGuiBaoCao} className="inline">
            <input type="hidden" name="tuanId" value={bc.tuan.id} /><input type="hidden" name="gui" value="1" />
            <NutGui className="nut-chinh">Gửi báo cáo cho GVCN</NutGui>
          </FormHanhDong>
        )}
        {bc.laQuanTri && bc.daGui && <span className="huy-hieu bg-green-100 text-green-800">✓ Đã gửi GVCN</span>}
      </div>

      <BanBaoCaoTuan p={p} bc={bc} ky={ky} />
    </div>
  );
}
