"use server";
import { revalidatePath } from "next/cache";
import { thongDiepLoi } from "@/lib/loi";
import type { KetQua } from "@/lib/ket-qua";
import { batBuocDangNhap, layIp } from "@/lib/auth/phien-hien-tai";
import { luuThongTinTruong } from "@/lib/services/thong-tin-truong";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function hdLuuThongTinTruong(_: KetQua, f: FormData): Promise<KetQua> {
  const p = await batBuocDangNhap();
  try {
    await luuThongTinTruong(p, {
      tenTruong: s(f, "tenTruong"), tenDonVi: s(f, "tenDonVi"), capTren: s(f, "capTren"),
      diaDanh: s(f, "diaDanh"), xaPhuong: s(f, "xaPhuong"), biThu: s(f, "biThu"), hieuTruong: s(f, "hieuTruong"),
    }, await layIp());
    revalidatePath("/", "layout");
    return { thongBao: "Đã lưu thông tin trường.", lan: Date.now() };
  } catch (e) {
    return { loi: thongDiepLoi(e), lan: Date.now() };
  }
}
