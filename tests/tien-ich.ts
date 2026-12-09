import { Client } from "pg";
import { taoQthtDauTien, taoTruong, taoQtt } from "@/lib/services/he-thong";
import { dangNhapTruong, dangNhapQtht, docPhien, doiMatKhau, type PhienQtht, type PhienTruong } from "@/lib/services/xac-thuc";

let dem = 0;
export function ten(tienTo: string) {
  dem++;
  return `${tienTo}${Date.now().toString(36)}${dem}`;
}

/** Kết nối superuser chỉ để kiểm tra kết quả (không dùng trong ứng dụng). */
export async function admin() {
  const c = new Client({ connectionString: process.env.TEST_ADMIN_URL });
  await c.connect();
  await c.query("SET search_path = qldt");
  return c;
}

export async function taoQtht(): Promise<{ phien: PhienQtht; token: string; tenDangNhap: string; matKhau: string }> {
  const tenDangNhap = ten("qtht");
  const matKhau = "MatKhauQtht123";
  await taoQthtDauTien({ tenDangNhap, hoTen: "Quản trị hệ thống", matKhau });
  const { token } = await dangNhapQtht({ tenDangNhap, matKhau });
  const phien = (await docPhien(token)) as PhienQtht;
  return { phien, token, tenDangNhap, matKhau };
}

/** Tạo một trường + tài khoản QTT đã đổi mật khẩu, trả về phiên QTT. */
export async function taoTruongVaQtt(qtht: PhienQtht) {
  const ma = ten("T");
  const truongId = await taoTruong(qtht, { ma, ten: `Trường ${ma}`, laGiaLap: true });
  const tenDangNhap = "qtt";
  const { matKhauTam } = await taoQtt(qtht, truongId, { tenDangNhap, hoTen: "Quản trị trường" });
  const { token: t1 } = await dangNhapTruong({ maTruong: ma, tenDangNhap, matKhau: matKhauTam });
  const p1 = (await docPhien(t1)) as PhienTruong;
  const matKhau = "MatKhauMoi123";
  await doiMatKhau(p1, { matKhauCu: matKhauTam, matKhauMoi: matKhau });
  const { token } = await dangNhapTruong({ maTruong: ma, tenDangNhap, matKhau });
  const phien = (await docPhien(token)) as PhienTruong;
  return { ma, truongId, phien, token, matKhau };
}

export async function dangNhapLai(ma: string, tenDangNhap: string, matKhau: string) {
  const { token } = await dangNhapTruong({ maTruong: ma, tenDangNhap, matKhau });
  return { token, phien: (await docPhien(token)) as PhienTruong };
}
