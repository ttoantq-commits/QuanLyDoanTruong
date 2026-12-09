"use client";
import { usePathname } from "next/navigation";
import { MENU, mucDangMo } from "@/lib/menu";

/** Tiêu đề trang cấu hình (các mục cấu hình nằm riêng trong menu). */
export function TieuDeCauHinh() {
  const d = usePathname();
  const ds = MENU.filter((m) => m.nhom === "Cấu hình");
  const m = ds.find((x) => x.href === mucDangMo(ds, d));
  return <h1 className="text-lg font-bold">{m?.ten ?? "Cấu hình"}</h1>;
}
