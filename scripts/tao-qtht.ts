// Tạo tài khoản Quản trị hệ thống (QTHT). Chạy một lần khi cài đặt:
//   npm run tao-qtht -- <ten_dang_nhap> "<Họ tên>" <mat_khau>
import { napEnv } from "./env";
napEnv();

async function main() {
  const [tenDangNhap, hoTen, matKhau] = process.argv.slice(2);
  if (!tenDangNhap || !hoTen || !matKhau) {
    console.error('Cách dùng: npm run tao-qtht -- <ten_dang_nhap> "<Họ tên>" <mat_khau>');
    process.exit(1);
  }
  const { taoQthtDauTien } = await import("../src/lib/services/he-thong");
  const { dongPool } = await import("../src/lib/db");
  try {
    await taoQthtDauTien({ tenDangNhap, hoTen, matKhau });
    console.log(`Đã tạo tài khoản quản trị hệ thống "${tenDangNhap}". Đăng nhập tại /he-thong/dang-nhap`);
  } catch (e) {
    const { thongDiepLoi } = await import("../src/lib/loi");
    console.error("Không tạo được:", thongDiepLoi(e));
    process.exitCode = 1;
  } finally {
    await dongPool();
  }
}
main();
