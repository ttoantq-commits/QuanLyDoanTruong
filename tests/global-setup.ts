// Tạo CSDL kiểm thử mới tinh (qldt_kiem_thu) mỗi lần chạy, chạy migration, rồi cho các bài kiểm thử dùng.
// Cần biến TEST_DATABASE_ADMIN_URL (mặc định postgres://postgres:postgres@localhost:5432/qldt_kiem_thu).
import { Client } from "pg";
import { napEnv } from "../scripts/env";
import { chayMigration } from "../scripts/migrate";

export default async function setup() {
  napEnv();
  const admin = process.env.TEST_DATABASE_ADMIN_URL ?? "postgres://postgres:postgres@localhost:5432/qldt_kiem_thu";
  const url = new URL(admin);
  const ten = url.pathname.slice(1);
  if (!/kiem_thu|test/.test(ten)) throw new Error("Tên CSDL kiểm thử phải chứa 'kiem_thu' hoặc 'test' để tránh xóa nhầm CSDL thật.");
  const goc = new URL(admin);
  goc.pathname = "/postgres";
  const c = new Client({ connectionString: goc.toString() });
  await c.connect();
  await c.query(`DROP DATABASE IF EXISTS "${ten}" WITH (FORCE)`);
  await c.end();
  const matKhau = process.env.QLDT_APP_PASSWORD ?? "kiem_thu_app";
  await chayMigration(admin, matKhau, () => {});
  const app = new URL(admin);
  app.username = "qldt_app";
  app.password = matKhau;
  process.env.APP_DATABASE_URL = app.toString();
  process.env.TEST_ADMIN_URL = admin;
}
