// Mã hóa AES-256-GCM cho bí mật lưu trong CSDL (token Google...). Khóa lấy từ KHOA_MA_HOA (biến môi trường, không có trong mã nguồn).
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function khoa(muc: string): Buffer {
  const bi = process.env.KHOA_MA_HOA || process.env.DATABASE_URL || process.env.DATABASE_ADMIN_URL || "";
  if (!bi) throw new Error("Thiếu khóa mã hóa (KHOA_MA_HOA).");
  return createHash("sha256").update(`qldt-${muc}|${bi}`).digest();
}
export function maHoa(s: string, muc: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", khoa(muc), iv);
  const du = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), du]);
}
export function giaiMa(b: Buffer, muc: string): string {
  const d = createDecipheriv("aes-256-gcm", khoa(muc), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
