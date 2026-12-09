// Gửi email qua SMTP (mặc định Gmail). Cấu hình bằng biến môi trường:
//   SMTP_USER, SMTP_PASS (Gmail: "mật khẩu ứng dụng" 16 ký tự), tùy chọn SMTP_HOST, SMTP_PORT, SMTP_FROM.
import "server-only";
import nodemailer from "nodemailer";

export const coGuiEmail = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);

let may: nodemailer.Transporter | null = null;

export async function guiEmail(v: { den: string; tieuDe: string; noiDung: string; html?: string }) {
  if (!coGuiEmail()) throw new Error("Chưa cấu hình gửi email (SMTP_USER/SMTP_PASS).");
  if (process.env.SMTP_GIA === "1") { // dùng khi kiểm thử: không gửi thật
    (globalThis as { __emailDaGui?: unknown[] }).__emailDaGui?.push(v);
    return;
  }
  const port = Number(process.env.SMTP_PORT || 465);
  may ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com", port, secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await may.sendMail({
    from: process.env.SMTP_FROM || `"Thi đua Đoàn trường" <${process.env.SMTP_USER}>`,
    to: v.den, subject: v.tieuDe, text: v.noiDung, html: v.html,
  });
}
