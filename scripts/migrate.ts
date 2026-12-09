// Tạo CSDL (nếu chưa có), vai trò qldt_owner/qldt_app, rồi chạy lần lượt các tệp db/migrations/*.sql chưa chạy.
// Cách dùng: npm run db:migrate
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { napEnv } from "./env";

napEnv();

export async function chayMigration(adminUrl: string, appPassword: string, log = console.log) {
  const url = new URL(adminUrl);
  const tenCsdl = url.pathname.replace(/^\//, "") || "qldt";

  // 1. Tạo CSDL nếu chưa có (kết nối vào CSDL "postgres")
  const urlGoc = new URL(adminUrl);
  urlGoc.pathname = "/postgres";
  const goc = new Client({ connectionString: urlGoc.toString() });
  await goc.connect();
  const co = await goc.query("SELECT 1 FROM pg_database WHERE datname = $1", [tenCsdl]);
  if (co.rowCount === 0) {
    await goc.query(`CREATE DATABASE "${tenCsdl.replace(/"/g, '""')}"`);
    log(`Đã tạo CSDL ${tenCsdl}`);
  }
  // 2. Vai trò (dùng chung cho cả cụm PostgreSQL)
  const vt = await goc.query("SELECT rolname FROM pg_roles WHERE rolname IN ('qldt_owner','qldt_app')");
  const daCo = new Set(vt.rows.map((r) => r.rolname));
  if (!daCo.has("qldt_owner")) await goc.query("CREATE ROLE qldt_owner NOLOGIN");
  const matKhau = appPassword.replace(/'/g, "''");
  if (!daCo.has("qldt_app")) {
    await goc.query(`CREATE ROLE qldt_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE PASSWORD '${matKhau}'`);
  } else {
    await goc.query(`ALTER ROLE qldt_app PASSWORD '${matKhau}'`);
  }
  await goc.end();

  // 3. Chạy migration
  const db = new Client({ connectionString: adminUrl });
  await db.connect();
  try {
    await db.query("REVOKE ALL ON SCHEMA public FROM PUBLIC");
    await db.query(`GRANT CONNECT ON DATABASE "${tenCsdl.replace(/"/g, '""')}" TO qldt_app`);
    await db.query(`CREATE TABLE IF NOT EXISTS public.schema_migrations (ten text PRIMARY KEY, chay_luc timestamptz NOT NULL DEFAULT now())`);
    const daChay = new Set((await db.query("SELECT ten FROM public.schema_migrations")).rows.map((r) => r.ten));
    const thuMuc = path.resolve(__dirname, "..", "db", "migrations");
    const tep = fs.readdirSync(thuMuc).filter((f) => f.endsWith(".sql")).sort();
    for (const f of tep) {
      if (daChay.has(f)) continue;
      const sql = fs.readFileSync(path.join(thuMuc, f), "utf8");
      await db.query("BEGIN");
      try {
        await db.query(sql);
        await db.query("INSERT INTO public.schema_migrations (ten) VALUES ($1)", [f]);
        await db.query("COMMIT");
        log(`✔ Đã chạy ${f}`);
      } catch (e) {
        await db.query("ROLLBACK");
        throw new Error(`Lỗi khi chạy ${f}: ${(e as Error).message}`);
      }
    }
    log("CSDL đã cập nhật xong.");
  } finally {
    await db.end();
  }
}

if (require.main === module) {
  const admin = process.env.DATABASE_ADMIN_URL;
  const app = process.env.QLDT_APP_PASSWORD;
  if (!admin || !app) {
    console.error("Thiếu DATABASE_ADMIN_URL hoặc QLDT_APP_PASSWORD trong tệp .env");
    process.exit(1);
  }
  chayMigration(admin, app).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
