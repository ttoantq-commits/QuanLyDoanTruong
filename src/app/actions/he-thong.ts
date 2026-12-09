"use server";
import { revalidatePath } from "next/cache";
import { thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocQtht, layIp } from "@/lib/auth/phien-hien-tai";
import * as ht from "@/lib/services/he-thong";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

async function chay(fn: () => Promise<KetQua>): Promise<KetQua> {
  try {
    const kq = await fn();
    revalidatePath("/he-thong", "layout");
    return { ...kq, lan: Date.now() };
  } catch (e) {
    return { loi: thongDiepLoi(e), lan: Date.now() };
  }
}

export async function hanhDongTaoTruong(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocQtht();
  return chay(async () => {
    await ht.taoTruong(p, { ma: s(f, "ma"), ten: s(f, "ten"), laGiaLap: s(f, "laGiaLap") === "1" }, await layIp());
    return { thongBao: `Đã tạo trường ${s(f, "ma").trim()}.` };
  });
}

export async function hanhDongSuaTruong(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocQtht();
  return chay(async () => {
    await ht.suaTruong(p, s(f, "truongId"), {
      ten: f.has("ten") ? s(f, "ten") : undefined,
      trangThai: f.has("trangThai") ? (s(f, "trangThai") as ht.TruongTomTat["trangThai"]) : undefined,
    }, await layIp());
    return { thongBao: "Đã lưu." };
  });
}

export async function hanhDongTaoQtt(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocQtht();
  return chay(async () => {
    const r = await ht.taoQtt(p, s(f, "truongId"), { tenDangNhap: s(f, "tenDangNhap"), hoTen: s(f, "hoTen") }, await layIp());
    return { thongBao: `Đã tạo tài khoản quản trị trường "${s(f, "tenDangNhap").trim()}".`, matKhauTam: r.matKhauTam };
  });
}

export async function hanhDongDatLaiMkQtt(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocQtht();
  return chay(async () => {
    const r = await ht.datLaiMatKhauQtt(p, s(f, "truongId"), s(f, "id"), await layIp());
    return { thongBao: "Đã đặt lại mật khẩu (tài khoản được mở khóa).", matKhauTam: r.matKhauTam };
  });
}

export async function hanhDongKhoaQtt(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocQtht();
  const khoa = s(f, "khoa") === "1";
  return chay(async () => {
    await ht.khoaQtt(p, s(f, "truongId"), s(f, "id"), khoa, await layIp());
    return { thongBao: khoa ? "Đã khóa." : "Đã mở khóa." };
  });
}
