// Tạo dữ liệu mẫu để dùng thử: 1 QTHT, 2 trường (1 thật + 1 giả lập), mỗi trường đủ các vai trò.
// Mọi tài khoản mẫu có mật khẩu "matkhau123" và KHÔNG bắt đổi mật khẩu (chỉ dùng để thử, không dùng khi chạy thật).
//   npm run du-lieu-mau
import { napEnv } from "./env";
napEnv();

async function main() {
  const { giaoDich, dongPool } = await import("../src/lib/db");
  const { bamMatKhau } = await import("../src/lib/auth/mat-khau");
  const mk = await bamMatKhau("matkhau123");
  try {
    const coSan = await giaoDich({ cheDo: "KHONG" }, async (c) => (await c.query(`SELECT count(*)::int AS n FROM truong`)).rows[0].n);
    if (coSan > 0) {
      console.log("CSDL đã có trường, bỏ qua tạo dữ liệu mẫu.");
      return;
    }
    const qthtId = await giaoDich({ cheDo: "KHONG" }, async (c) =>
      (await c.query(
        `INSERT INTO quan_tri_he_thong (ten_dang_nhap, ho_ten, mat_khau_bam, phai_doi_mk) VALUES ('admin','Quản trị hệ thống',$1,$2) RETURNING id`,
        [mk, !!process.env.VERCEL], // trên Internet (Vercel): bắt đổi mật khẩu admin ngay lần đầu đăng nhập
      )).rows[0].id,
    );
    const truong = [
      { ma: "MINHQUANG", ten: "Trường THPT Minh Quang", gia: false },
      { ma: "GIALAP", ten: "Trường giả lập (kiểm tra cách ly)", gia: true },
    ];
    const taiKhoan: [string, string, string[]][] = [
      ["qtt", "Quản trị trường", ["QUAN_TRI_TRUONG"]],
      ["phutrach", "Phụ trách thi đua", ["PHU_TRACH"]],
      ["doantruong", "Bí thư Đoàn trường", ["DOAN_TRUONG"]],
      ["codo1", "Cờ đỏ 1", ["CO_DO"]],
      ["bgh", "Ban giám hiệu", ["BGH"]],
    ];
    for (const t of truong) {
      const truongId = await giaoDich({ cheDo: "HE_THONG", qthtId: String(qthtId) }, async (c) =>
        String((await c.query(`INSERT INTO truong (ma, ten, la_gia_lap) VALUES ($1,$2,$3) RETURNING id`, [t.ma, t.ten, t.gia])).rows[0].id),
      );
      await giaoDich({ cheDo: "TRUONG", truongId, nguoiDungId: "" }, async (c) => {
        for (const [ten, hoTen, vts] of taiKhoan) {
          const id = (await c.query(
            `INSERT INTO nguoi_dung (truong_id, ten_dang_nhap, ho_ten, mat_khau_bam, phai_doi_mk) VALUES ($1,$2,$3,$4,false) RETURNING id`,
            [truongId, `${t.ma.toLowerCase()}.${ten}`, hoTen, mk],
          )).rows[0].id;
          for (const vt of vts) await c.query(`INSERT INTO vai_tro_nguoi_dung (truong_id, nguoi_dung_id, vai_tro) VALUES ($1,$2,$3)`, [truongId, id, vt]);
        }
      });
    }
    console.log("Đã tạo dữ liệu mẫu:");
    console.log("  Quản trị hệ thống: /he-thong/dang-nhap  admin / matkhau123");
    console.log("  Trường MINHQUANG và GIALAP, tài khoản <mã>.qtt, .phutrach, .doantruong, .codo1, .bgh (vd minhquang.phutrach) – mật khẩu matkhau123");
  } finally {
    await dongPool();
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
