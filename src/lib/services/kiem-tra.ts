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
