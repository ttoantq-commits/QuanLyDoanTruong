import type { Metadata } from "next";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { layThongTinTruong } from "@/lib/services/thong-tin-truong";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { hdLuuThongTinTruong } from "@/app/actions/thong-tin-truong";
import { hdGuiThuEmail, hdLuuEmailTruong } from "@/app/actions/email";
import { cauHinhEmailTruong } from "@/lib/services/email-tai-khoan";

export const metadata: Metadata = { title: "Thiết đặt trường" };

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
  const em = sua ? await cauHinhEmailTruong(p) : null;
  return (
    <div className="space-y-4">
      <section className="the">
        <h1 className="text-lg font-bold">Thiết đặt trường</h1>
        <p className="text-sm text-slate-500">Mã trường: <b>{t.ma}</b> (dùng khi đăng nhập){t.email && <> · Email người đăng ký: {t.email}</>}</p>
      </section>
      <FormHanhDong action={hdLuuThongTinTruong} className="the space-y-3">
        <div className="grid gap-3 lg:grid-cols-3">
        <O sua={sua} ten="tenTruong" nhan="Tên trường" gt={t.tenTruong} bb />
        <O sua={sua} ten="diaDanh" nhan="Tỉnh/thành" gt={t.diaDanh} goiY="Tuyên Quang" />
        <O sua={sua} ten="xaPhuong" nhan="Xã/phường" gt={t.xaPhuong} goiY="Xã Minh Quang" />
        </div>
        <h2 className="pt-2 font-bold">Tổ chức Đoàn</h2>
        <div className="grid gap-3 lg:grid-cols-2">
        <O sua={sua} ten="tenDonVi" nhan="Tên đơn vị" gt={t.tenDonVi} bb goiY="Đoàn trường THPT Minh Quang" />
        <O sua={sua} ten="capTren" nhan="Cấp trên trực tiếp" gt={t.capTren} goiY="Để trống = Đoàn xã/phường ở trên" />
        <O sua={sua} ten="biThu" nhan="Bí thư Đoàn trường" gt={t.biThu} />
        <O sua={sua} ten="hieuTruong" nhan="Hiệu trưởng" gt={t.hieuTruong} />
        </div>
        {sua ? <NutGui>Lưu</NutGui> : <p className="text-xs text-slate-500">Chỉ Quản trị trường sửa được.</p>}
      </FormHanhDong>
      {em && (
        <section className="the space-y-3">
          <h2 className="font-bold">Tài khoản Gmail Đoàn trường {em.hoatDong ? <span className="huy-hieu ml-1 bg-green-100 text-green-800">✓ Đang hoạt động</span>
            : em.daCo ? <span className="huy-hieu ml-1 bg-amber-100 text-amber-800">Đã lưu, gửi thử chưa thành công</span>
            : <span className="huy-hieu ml-1 bg-slate-100 text-slate-600">Chưa cài</span>}</h2>
          <p className="text-sm text-slate-600">Gmail chung của Đoàn trường: hệ thống dùng để gửi thư (quên mật khẩu, thông báo) cho mọi người trong trường; cũng nên dùng chính Gmail này khi kết nối Google Sheets. Mật khẩu được mã hóa khi lưu, không ai xem lại được.</p>
          <FormHanhDong action={hdLuuEmailTruong} className="grid gap-3 lg:grid-cols-3">
            <div><label className="nhan" htmlFor="diaChi">Địa chỉ Gmail của Đoàn trường</label>
              <div className="relative"><input id="diaChi" name="diaChi" type="email" className={`o-nhap ${em.hoatDong ? "pr-10" : ""}`} defaultValue={em.diaChi} placeholder="doantruong.minhquang@gmail.com" autoComplete="off" />
              {em.hoatDong && <span className="absolute inset-y-0 right-3 flex items-center text-xl font-bold text-green-600" title="Đã gửi thử thành công">✓</span>}</div></div>
            <div><label className="nhan" htmlFor="matKhauUd">Mật khẩu ứng dụng (16 ký tự){em.daCo && " – để trống nếu không đổi"}</label>
              <input id="matKhauUd" name="matKhau" type="password" className="o-nhap" autoComplete="new-password" placeholder={em.daCo ? "•••• •••• •••• ••••" : "abcd efgh ijkl mnop"} /></div>
            <div><label className="nhan" htmlFor="tenHienThi">Tên người gửi hiển thị</label>
              <input id="tenHienThi" name="tenHienThi" className="o-nhap" maxLength={200} defaultValue={em.tenHienThi} placeholder={t.tenDonVi || "Đoàn trường"} /></div>
            <div className="lg:col-span-3"><NutGui>Lưu và gửi thử</NutGui></div>
          </FormHanhDong>
          {em.daCo && (
            <FormHanhDong action={hdGuiThuEmail}>
              <NutGui className="nut-phu">Gửi thư thử</NutGui>
            </FormHanhDong>
          )}
          <details className="text-sm text-slate-600">
            <summary className="cursor-pointer text-doan">Cách lấy mật khẩu ứng dụng Gmail</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Đăng nhập Gmail của Đoàn trường, bật <b>Xác minh 2 bước</b> (myaccount.google.com › Bảo mật).</li>
              <li>Mở <a className="text-doan underline" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">myaccount.google.com/apppasswords</a>, đặt tên “Thi dua”, bấm Tạo.</li>
              <li>Chép 16 ký tự Google hiện ra vào ô “Mật khẩu ứng dụng” ở trên, bấm Lưu rồi Gửi thư thử.</li>
            </ol>
            <p className="mt-2">Để tắt gửi thư: xóa trống ô Gmail rồi bấm Lưu.</p>
          </details>
        </section>
      )}
    </div>
  );
}
