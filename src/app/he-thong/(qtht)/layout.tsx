import Link from "next/link";
import { batBuocQtht, layPhienTruong } from "@/lib/auth/phien-hien-tai";
import { hanhDongDangXuatQtht } from "@/app/actions/xac-thuc";

export default async function BoCucQtht({ children }: { children: React.ReactNode }) {
  const p = await batBuocQtht();
  const coTruong = !!(await layPhienTruong());
  return (
    <div className="min-h-dvh">
      <header className="bg-slate-800 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/he-thong" className="font-bold">Quản trị hệ thống</Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-slate-300 sm:inline">{p.qtht.hoTen}</span>
            {coTruong && <Link href="/tong-quan" className="text-slate-300 hover:text-white">Vào trường</Link>}
            <Link href="/he-thong/doi-mat-khau" className="text-slate-300 hover:text-white">Đổi mật khẩu</Link>
            <form action={hanhDongDangXuatQtht}><button className="rounded bg-white/10 px-2 py-1 hover:bg-white/20">Đăng xuất</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5">{children}</main>
    </div>
  );
}
