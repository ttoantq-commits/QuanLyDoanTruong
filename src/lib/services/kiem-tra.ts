import { z } from "zod";
import { LoiNghiepVu } from "@/lib/loi";

export function kiemTra<T>(schema: z.ZodType<T>, v: unknown): T {
  const r = schema.safeParse(v);
  if (!r.success) throw new LoiNghiepVu(r.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
  return r.data;
}

export const TEN_DANG_NHAP = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9._-]{3,50}$/, "Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch; 3–50 ký tự.");
export const HO_TEN = z.string().trim().min(1, "Vui lòng nhập họ tên.").max(100, "Họ tên quá dài.");
export const ID = z.string().regex(/^\d{1,18}$/, "Mã bản ghi không hợp lệ.");

/** Chuẩn hóa CCCD: bỏ khoảng trắng / dấu chấm, bù số 0 đầu bị Excel làm mất. Trả "" nếu trống. */
export function chuanCccd(v: string | null | undefined): string {
  let s = (v ?? "").replace(/[\s.'’-]/g, "");
  if (!s) return "";
  if (/^\d{10,11}$/.test(s)) s = s.padStart(12, "0");
  if (!/^\d{12}$/.test(s)) throw new LoiNghiepVu(`CCCD "${v}" phải gồm 12 chữ số.`);
  return s;
}
/** CCCD bắt buộc. */
export function canCccd(v: string | null | undefined): string {
  const s = chuanCccd(v);
  if (!s) throw new LoiNghiepVu("Thiếu số CCCD.");
  return s;
}
