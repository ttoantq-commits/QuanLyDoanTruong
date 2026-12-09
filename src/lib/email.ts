// Gửi email qua SMTP. Mỗi trường khai báo Gmail riêng (Thiết đặt trường); biến môi trường SMTP_USER/SMTP_PASS chỉ là dự phòng.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";

export type CauHinhGui = { diaChi: string; matKhau: string; tenHienThi?: string | null };

export const coGuiEmailMacDinh = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);

function khoa(): Buffer {
  const bi = process.env.KHOA_MA_HOA || process.env.DATABASE_URL || process.env.DATABASE_ADMIN_URL || "";
  if (!bi) throw new Error("Thiếu khóa mã hóa (KHOA_MA_HOA).");
  return createHash("sha256").update(`qldt-email|${bi}`).digest();
}
export function maHoa(s: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", khoa(), iv);
  const du = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), du]);
}
export function giaiMa(b: Buffer): string {
  const d = createDecipheriv("aes-256-gcm", khoa(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

export async function guiEmail(v: { den: string; tieuDe: string; noiDung: string; html?: string }, ch?: CauHinhGui | null) {
  const cfg = ch ?? (coGuiEmailMacDinh() ? { diaChi: process.env.SMTP_USER!, matKhau: process.env.SMTP_PASS!, tenHienThi: null } : null);
  if (!cfg) throw new Error("Chưa cấu hình gửi email.");
  if (process.env.SMTP_GIA === "1") { // kiểm thử: không gửi thật
    (globalThis as { __emailDaGui?: unknown[] }).__emailDaGui?.push({ ...v, tu: cfg.diaChi });
    return;
  }
  const port = Number(process.env.SMTP_PORT || 465);
  const may = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com", port, secure: port === 465,
    auth: { user: cfg.diaChi, pass: cfg.matKhau.replace(/\s+/g, "") },
  });
  await may.sendMail({
    from: { name: cfg.tenHienThi || "Thi đua Đoàn trường", address: cfg.diaChi },
    to: v.den, subject: v.tieuDe, text: v.noiDung, html: v.html,
  });
}
