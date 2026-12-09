"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { mucDangMo } from "@/lib/menu";

export function MenuChinh({ muc }: { muc: { href: string; ten: string }[] }) {
  const duongDan = usePathname();
  const hienTai = mucDangMo(muc, duongDan);
  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-2">
      {muc.map((m) => {
        const dangMo = hienTai === m.href;
        return (
          <Link key={m.href} href={m.href}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium ${dangMo ? "bg-white text-doan" : "text-blue-100 hover:bg-white/10"}`}>
            {m.ten}
          </Link>
        );
      })}
    </nav>
  );
}
