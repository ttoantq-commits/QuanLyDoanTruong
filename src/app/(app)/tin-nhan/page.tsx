import type { Metadata } from "next";
import Link from "next/link";
import { batBuocDangNhap } from "@/lib/auth/phien-hien-tai";
import { coVaiTro } from "@/lib/services/phan-quyen";
import { QUAN_TRI_CHAT, docNhom, docRieng, dsHoiThoai } from "@/lib/services/tin-nhan";
import { KhungChat } from "@/components/khung-chat";
import { gioVN } from "@/lib/dinh-dang";

export const metadata: Metadata = { title: "Tin nhắn" };

export default async function TrangTinNhan({ searchParams }: { searchParams: Promise<{ kenh?: string; cd?: string }> }) {
  const p = await batBuocDangNhap();
  const qt = coVaiTro(p, ...QUAN_TRI_CHAT);
  if (!qt && !coVaiTro(p, "CO_DO")) return <p className="the text-sm">Tin nhắn dành cho đội cờ đỏ và quản trị.</p>;
  const sp = await searchParams;
  const kenh = sp.kenh === "rieng" ? "rieng" : "nhom";
  const tab = (k: string, ten: string) => (
    <Link href={`/tin-nhan?kenh=${k}`} className={`flex-1 rounded-lg border px-3 py-2 text-center text-sm font-medium ${kenh === k ? "border-doan bg-blue-50 text-doan" : "border-slate-300 text-slate-600"}`}>{ten}</Link>
  );
  let noiDung: React.ReactNode;
  if (kenh === "nhom") {
    noiDung = <KhungChat ds={await docNhom(p)} toi={p.nguoiDung.id} />;
  } else if (!qt) {
    noiDung = <KhungChat ds={await docRieng(p, p.nguoiDung.id)} toi={p.nguoiDung.id} coDoId={p.nguoiDung.id} />;
  } else if (sp.cd) {
    const ht = (await dsHoiThoai(p)).find((h) => h.coDoId === sp.cd);
    noiDung = (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <Link href="/tin-nhan?kenh=rieng" className="text-sm text-doan">← Danh sách cờ đỏ</Link>
        <div className="font-semibold">{ht?.hoTen} <span className="text-sm font-normal text-slate-500">{ht?.tenDangNhap}</span></div>
        <KhungChat ds={await docRieng(p, sp.cd)} toi={p.nguoiDung.id} coDoId={sp.cd} />
      </div>
    );
  } else {
    const ds = await dsHoiThoai(p);
    noiDung = (
      <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
        {ds.map((h) => (
          <li key={h.coDoId}>
            <Link href={`/tin-nhan?kenh=rieng&cd=${h.coDoId}`} className="block px-3 py-2 hover:bg-slate-50">
              <div className="flex justify-between gap-2"><b className="text-sm">{h.hoTen}</b>{h.cuoiLuc && <span className="text-xs text-slate-400">{gioVN(h.cuoiLuc)}</span>}</div>
              <div className="truncate text-xs text-slate-500">{h.cuoi ?? "Chưa có tin nhắn"}</div>
            </Link>
          </li>
        ))}
        {ds.length === 0 && <li className="px-3 py-4 text-sm text-slate-400">Chưa có tài khoản cờ đỏ.</li>}
      </ul>
    );
  }
  return (
    // Vừa khít màn hình: chỉ khung tin nhắn có thanh cuộn (top bar 3.5rem + lề main 2 × 1.25rem).
    <div className="the flex h-[calc(100dvh-6rem)] min-h-96 flex-col gap-3">
      <h1 className="text-lg font-bold">Tin nhắn</h1>
      <div className="flex gap-2">{tab("nhom", "Nhóm cờ đỏ")}{tab("rieng", qt ? "Chat riêng với cờ đỏ" : "Chat riêng với quản trị")}</div>
      {noiDung}
    </div>
  );
}
