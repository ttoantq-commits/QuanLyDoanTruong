import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { batBuocQtht } from "@/lib/auth/phien-hien-tai";
import { danhSachQtt, danhSachTruong } from "@/lib/services/he-thong";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hanhDongDatLaiMkQtt, hanhDongKhoaQtt, hanhDongSuaTruong, hanhDongTaoQtt } from "@/app/actions/he-thong";
import { TEN_TRANG_THAI_TRUONG, TrangThaiTruong } from "../../trang-thai";

export const metadata: Metadata = { title: "Quản lý trường" };

export default async function TrangTruong({ params }: { params: Promise<{ id: string }> }) {
  const p = await batBuocQtht();
  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) notFound();
  const t = (await danhSachTruong(p)).find((x) => x.id === id);
  if (!t) notFound();
  const qtt = await danhSachQtt(p, id);
  return (
    <div className="space-y-5">
      <Link href="/he-thong" className="text-sm text-doan">← Danh sách trường</Link>
      <section className="the space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-bold">{t.ten}</h1>
          <span className="font-mono text-sm text-slate-500">{t.ma}</span>
          <TrangThaiTruong tt={t.trangThai} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormHanhDong action={hanhDongSuaTruong} className="space-y-2">
            <input type="hidden" name="truongId" value={t.id} />
            <label className="nhan">Đổi tên trường</label>
            <input name="ten" className="o-nhap" defaultValue={t.ten} required maxLength={200} />
            <NutGui className="nut-phu nut-nho">Lưu tên</NutGui>
          </FormHanhDong>
          <FormHanhDong action={hanhDongSuaTruong} className="space-y-2"
            xacNhan="Đổi trạng thái trường? Tạm khóa hoặc ngừng hoạt động sẽ đăng xuất ngay mọi người dùng của trường.">
            <input type="hidden" name="truongId" value={t.id} />
            <label className="nhan">Trạng thái</label>
            <select name="trangThai" className="o-nhap" defaultValue={t.trangThai}>
              {Object.entries(TEN_TRANG_THAI_TRUONG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <NutGui className="nut-phu nut-nho">Lưu trạng thái</NutGui>
          </FormHanhDong>
        </div>
        <p className="text-xs text-slate-500">Không có chức năng xóa trường. Tạm khóa/ngừng hoạt động không xóa dữ liệu; mở lại là dùng tiếp.</p>
      </section>

      <section className="the space-y-3">
        <h2 className="text-base font-bold">Tài khoản Quản trị trường</h2>
        <ul className="space-y-2">
          {qtt.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
              <div>
                <div className="font-medium">{q.hoTen}</div>
                <div className="text-sm text-slate-500">{q.tenDangNhap}
                  {!q.kichHoat && <span className="huy-hieu ml-2 bg-red-100 text-red-700">Đã khóa</span>}
                  {q.phaiDoiMk && <span className="huy-hieu ml-2 bg-amber-100 text-amber-800">Chưa đổi mật khẩu tạm</span>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <FormHanhDong action={hanhDongDatLaiMkQtt} xacNhan="Đặt lại mật khẩu tạm cho tài khoản này?">
                  <input type="hidden" name="truongId" value={t.id} /><input type="hidden" name="id" value={q.id} />
                  <NutGui className="nut-phu nut-nho">Đặt lại mật khẩu</NutGui>
                </FormHanhDong>
                <FormHanhDong action={hanhDongKhoaQtt}>
                  <input type="hidden" name="truongId" value={t.id} /><input type="hidden" name="id" value={q.id} />
                  <input type="hidden" name="khoa" value={q.kichHoat ? "1" : "0"} />
                  <NutGui className={q.kichHoat ? "nut-nguy nut-nho" : "nut-phu nut-nho"}>{q.kichHoat ? "Khóa" : "Mở khóa"}</NutGui>
                </FormHanhDong>
              </div>
            </li>
          ))}
          {qtt.length === 0 && <li className="text-sm text-slate-400">Chưa có tài khoản quản trị trường.</li>}
        </ul>
        <FormHanhDong action={hanhDongTaoQtt} xoaSauKhiXong className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <input type="hidden" name="truongId" value={t.id} />
          <div>
            <label className="nhan">Họ tên</label>
            <input name="hoTen" className="o-nhap" required maxLength={100} />
          </div>
          <div>
            <label className="nhan">Tên đăng nhập</label>
            <input name="tenDangNhap" className="o-nhap" required pattern="[A-Za-z0-9._\-]{3,50}" autoCapitalize="none" />
          </div>
          <NutGui>Tạo QTT</NutGui>
        </FormHanhDong>
      </section>
    </div>
  );
}
