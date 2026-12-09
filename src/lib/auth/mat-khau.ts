import { hash, verify } from "@node-rs/argon2";
import { randomInt } from "node:crypto";
import { LoiNghiepVu } from "@/lib/loi";

// Argon2id với tham số mặc định của thư viện (m=19456 KiB, t=2, p=1 – mức OWASP khuyến nghị)
export function bamMatKhau(matKhau: string): Promise<string> {
  return hash(matKhau);
}

export async function dungMatKhau(bam: string, matKhau: string): Promise<boolean> {
  try {
    return await verify(bam, matKhau);
  } catch {
    return false;
  }
}

// Băm giả để thời gian trả lời như nhau khi tài khoản không tồn tại
const BAM_GIA = "$argon2id$v=19$m=19456,t=2,p=1$H6gPbN+/iEJhNbWJgN6SEw$rro9xg46cojLy8a9kumZVUKmX1W1i7afIT2N/8HLxI4";
export async function soSanhGia(matKhau: string) {
  await dungMatKhau(BAM_GIA, matKhau);
}

export function kiemTraMatKhauMoi(matKhau: string, tenDangNhap: string) {
  if (matKhau.length < 8) throw new LoiNghiepVu("Mật khẩu mới phải có ít nhất 8 ký tự.");
  if (matKhau.length > 200) throw new LoiNghiepVu("Mật khẩu quá dài.");
  const mk = matKhau.toLowerCase(), ten = tenDangNhap.toLowerCase();
  if (mk === ten || mk === ten.slice(ten.indexOf(".") + 1))
    throw new LoiNghiepVu("Mật khẩu không được trùng tên đăng nhập.");
}

/** Mật khẩu tạm dễ đọc (bỏ các ký tự dễ nhầm 0/O, 1/l/I), 10 ký tự. */
export function taoMatKhauTam(): string {
  const kyTu = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 10; i++) s += kyTu[randomInt(kyTu.length)];
  return s;
}
