"use client";
import { useActionState } from "react";
import { hanhDongDangKy } from "@/app/actions/dang-ky";
import { guiKhongXoa } from "@/components/dung-form";

export function FormDangKy({ google }: { google: { email: string; hoTen: string } | null }) {
  const [kq, guiDi, dangGui] = useActionState(hanhDongDangKy, null);
  return (
    <form onSubmit={guiKhongXoa(guiDi)} className="space-y-4">
      {google && <input type="hidden" name="google" value="1" />}
      <fieldset className="space-y-3">
        <legend className="mb-1 font-bold">1. Người đăng ký</legend>
        <div><label className="nhan" htmlFor="hoTen">Họ tên</label><input id="hoTen" name="hoTen" className="o-nhap" required maxLength={100} defaultValue={google?.hoTen} autoComplete="name" /></div>
        {google ? (
          <p className="text-sm">Email Google: <b>{google.email}</b></p>
        ) : (
          <>
            <div><label className="nhan" htmlFor="email">Email</label><input id="email" name="email" type="email" className="o-nhap" required autoComplete="email" /></div>
            <div><label className="nhan" htmlFor="matKhau">Mật khẩu (ít nhất 8 ký tự)</label><input id="matKhau" name="matKhau" type="password" className="o-nhap" required minLength={8} autoComplete="new-password" /></div>
            <div><label className="nhan" htmlFor="nhapLai">Nhập lại mật khẩu</label><input id="nhapLai" name="nhapLai" type="password" className="o-nhap" required autoComplete="new-password" /></div>
          </>
        )}
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="mb-1 font-bold">2. Trường</legend>
        <div><label className="nhan" htmlFor="tenTruong">Tên trường</label><input id="tenTruong" name="tenTruong" className="o-nhap" required maxLength={200} placeholder="Trường THPT Minh Quang" /></div>
        <div>
          <label className="nhan" htmlFor="maTruong">Mã trường (dùng khi đăng nhập, viết liền không dấu)</label>
          <input id="maTruong" name="maTruong" className="o-nhap uppercase" required pattern="[A-Za-z0-9_\-]{2,30}" autoCapitalize="characters" placeholder="MINHQUANG" />
        </div>
        <div><label className="nhan" htmlFor="diaDanh">Tỉnh/thành</label><input id="diaDanh" name="diaDanh" className="o-nhap" maxLength={100} placeholder="Tuyên Quang" /></div>
        <div><label className="nhan" htmlFor="xaPhuong">Xã/phường</label><input id="xaPhuong" name="xaPhuong" className="o-nhap" maxLength={100} placeholder="Xã Minh Quang" /></div>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="mb-1 font-bold">3. Tổ chức Đoàn</legend>
        <div><label className="nhan" htmlFor="tenDonVi">Tên đơn vị</label><input id="tenDonVi" name="tenDonVi" className="o-nhap" required maxLength={200} placeholder="Đoàn trường THPT Minh Quang" /></div>
        <div><label className="nhan" htmlFor="capTren">Cấp trên trực tiếp</label><input id="capTren" name="capTren" className="o-nhap" maxLength={200} placeholder="Để trống = Đoàn xã/phường ở trên" /></div>
      </fieldset>
      {kq?.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{kq.loi}</p>}
      <button className="nut-chinh w-full py-3 text-base" disabled={dangGui}>{dangGui ? "Đang tạo trường…" : "Đăng ký và vào hệ thống"}</button>
      <p className="text-xs text-slate-500">Bạn sẽ là Quản trị trường (tên đăng nhập <b>quantri</b>), tự tạo tài khoản cho Phụ trách thi đua, Đoàn trường, cờ đỏ, giáo viên chủ nhiệm, Ban giám hiệu. Năm học hiện tại được tạo sẵn.</p>
    </form>
  );
}
