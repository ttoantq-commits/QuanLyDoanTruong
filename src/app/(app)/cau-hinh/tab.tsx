"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TAB = [
  { href: "/cau-hinh", ten: "Năm học" },
  { href: "/cau-hinh/lop", ten: "Lớp" },
  { href: "/cau-hinh/tuan", ten: "Tuần & đợt" },
  { href: "/cau-hinh/co-do", ten: "Đội cờ đỏ" },
  { href: "/cau-hinh/tieu-chi", ten: "Tiêu chí & ngưỡng" },
];

export function TabCauHinh() {
  const d = usePathname();
  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto border-b border-slate-200 px-4">
      {TAB.map((t) => (
        <Link key={t.href} href={t.href}
          className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${d === t.href ? "border-doan text-doan" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
          {t.ten}
        </Link>
      ))}
    </nav>
  );
}
