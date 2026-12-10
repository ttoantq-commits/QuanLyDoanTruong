import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { hanhDongDangXuat } from "@/app/actions/xac-thuc";
import { hdKhaiBaoEmail } from "@/app/actions/google-sheets";
import { FormHanhDong } from "@/components/form-hanh-dong";
import { NutGui } from "@/components/nut-gui";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { canBoSungEmail, emailGoogleCuaToi } from "@/lib/services/dong-bo-sheet";
import { emailCuaToi } from "@/lib/services/email-tai-khoan";
import { duongAnToan } from "@/lib/google/luong";

export const metadata: Metadata = { title: "Email Google" };

export default async function TrangBoSungEmail({ searchParams }: { searchParams: Promise<{ loi?: string; ve?: string }> }) {
  const p = await batBuocDangNhap(true);
  const sp = await searchParams;
  const ve = duongAnToan(sp.ve, "/tong-quan");
  const [e, emailTk, batBuoc] = await Promise.all([emailGoogleCuaToi(p), emailCuaToi(p).catch(() => null), canBoSungEmail(p)]);
  const goiY = e?.email ?? emailTk ?? "";
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-10">
      <div>
        <h1 className="text-xl font-bold">{e && !e.daXacMinh ? "Xác minh email Google" : "Bổ sung email Google"}</h1>
        <p className="mt-1 text-sm text-slate-500">{p.truong.ten} · {p.nguoiDung.hoTen} ({p.nguoiDung.tenDangNhap})</p>
      </div>
      {sp.loi && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{sp.loi}</p>}
      <section className="the space-y-3 text-sm">
        <p>
          {coVaiTro(p, "DOAN_TRUONG") ? "Tài khoản Đoàn trường cần một email Google đã xác minh. " : ""}
          Email này dùng để kết nối Google Sheets của trường (file bảng theo dõi thi đua được tạo trong Google Drive của email này).
        </p>
        <p className="text-slate-600">Xác minh bằng cách đăng nhập Google đúng email đó. Hệ thống <b>không</b> nhận mật khẩu Google và không đọc Gmail.</p>
        <FormHanhDong action={hdKhaiBaoEmail} className="space-y-3">
          <input type="hidden" name="ve" value={ve} />
          <div>
            <label className="nhan" htmlFor="email">Email Google</label>
            <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" className="o-nhap" defaultValue={goiY} placeholder="ten@gmail.com" />
          </div>
          <NutGui className="nut-chinh w-full">{e?.daXacMinh ? "Đổi email và xác minh bằng Google" : "Lưu và xác minh bằng Google"}</NutGui>
        </FormHanhDong>
        {e?.daXacMinh && <p className="text-green-700">✓ Đã xác minh: <b>{e.email}</b></p>}
      </section>
      <div className="flex items-center justify-between text-sm">
        {batBuoc ? <span className="text-slate-500">Cần hoàn tất bước này để tiếp tục.</span> : <Link href={ve} className="text-doan">← Quay lại</Link>}
        <form action={hanhDongDangXuat}><button className="text-slate-500 underline">Đăng xuất</button></form>
      </div>
    </main>
  );
}
