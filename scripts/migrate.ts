// Tạo CSDL (nếu chưa có), vai trò qldt_owner/qldt_app, rồi chạy lần lượt các tệp db/migrations/*.sql chưa chạy.
// Cách dùng: npm run db:migrate
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { napEnv } from "./env";
import { matKhauApp, urlQuanTri } from "../src/lib/db/ket-noi";

napEnv();

/** Lệnh có thể làm mất dữ liệu: migration chứa các lệnh này bị từ chối, trừ khi có dòng "-- CHO-PHEP-NGUY-HIEM: <lý do>" (đã duyệt, đã sao lưu). */
const NGUY_HIEM = /\b(DROP\s+(TABLE|SCHEMA|DATABASE|COLUMN|OWNED)|TRUNCATE|DELETE\s+FROM|ALTER\s+TABLE\s+[^;]*\bDROP\s+(?!CONSTRAINT|DEFAULT|NOT\s+NULL)\w+)/i;
export function kiemTraMigration(ten: string, sql: string): void {
  if (/^--\s*CHO-PHEP-NGUY-HIEM:\s*\S/m.test(sql)) return;
  const boChuThich = sql.replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const m = boChuThich.match(NGUY_HIEM);
  if (m) {
    throw new Error(`Migration ${ten} có lệnh có thể làm mất dữ liệu ("${m[0].trim()}"). Đã dừng triển khai. `
      + `Nếu đã được duyệt và đã sao lưu, thêm dòng "-- CHO-PHEP-NGUY-HIEM: <lý do>" vào đầu tệp.`);
  }
}

export async function chayMigration(adminUrl: string, appPassword: string, log = console.log) {
  const url = new URL(adminUrl);
  const tenCsdl = url.pathname.replace(/^\//, "") || "qldt";

  // 1. Tạo CSDL nếu chưa có (thử kết nối trước; chỉ khi CSDL chưa tồn tại mới vào CSDL "postgres" để tạo)
  const thu = new Client({ connectionString: adminUrl });
  try {
    await thu.connect();
  } catch (e) {
    if ((e as { code?: string }).code !== "3D000") throw e;
    const urlGoc = new URL(adminUrl);
    urlGoc.pathname = "/postgres";
    const goc = new Client({ connectionString: urlGoc.toString() });
    await goc.connect();
    await goc.query(`CREATE DATABASE "${tenCsdl.replace(/"/g, '""')}"`);
    await goc.end();
    log(`Đã tạo CSDL ${tenCsdl}`);
  } finally {
    await thu.end().catch(() => {});
  }

  // 2. Vai trò (dùng chung cho cả cụm PostgreSQL). Không cần superuser: chỉ cần quyền CREATEROLE (như Neon).
  const db0 = new Client({ connectionString: adminUrl });
  await db0.connect();
  const vt = await db0.query("SELECT rolname FROM pg_roles WHERE rolname IN ('qldt_owner','qldt_app')");
  const daCo = new Set(vt.rows.map((r) => r.rolname));
  if (!daCo.has("qldt_owner")) await db0.query("CREATE ROLE qldt_owner NOLOGIN");
  const matKhau = appPassword.replace(/'/g, "''");
  if (!daCo.has("qldt_app")) {
    await db0.query(`CREATE ROLE qldt_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE PASSWORD '${matKhau}'`);
  } else {
    await db0.query(`ALTER ROLE qldt_app PASSWORD '${matKhau}'`);
  }
  // Người chạy migration phải "đóng vai" được qldt_owner (PostgreSQL 16 không tự cấp khi chỉ có CREATEROLE)
  const laThanhVien = await db0.query(
    "SELECT pg_has_role(current_user, 'qldt_owner', 'SET') AS co, (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS sieu",
  );
  if (!laThanhVien.rows[0].co && !laThanhVien.rows[0].sieu) await db0.query("GRANT qldt_owner TO current_user");
  await db0.end();

  // 3. Chạy migration
  const db = new Client({ connectionString: adminUrl });
  await db.connect();
  try {
    await db.query("REVOKE ALL ON SCHEMA public FROM PUBLIC");
    await db.query(`GRANT CONNECT ON DATABASE "${tenCsdl.replace(/"/g, '""')}" TO qldt_app`);
    await db.query(`ALTER ROLE qldt_app IN DATABASE "${tenCsdl.replace(/"/g, '""')}" SET search_path = qldt`).catch(() => {});
    await db.query(`CREATE TABLE IF NOT EXISTS public.schema_migrations (ten text PRIMARY KEY, chay_luc timestamptz NOT NULL DEFAULT now())`);
    const daChay = new Set((await db.query("SELECT ten FROM public.schema_migrations")).rows.map((r) => r.ten));
    const thuMuc = path.resolve(__dirname, "..", "db", "migrations");
    const tep = fs.readdirSync(thuMuc).filter((f) => f.endsWith(".sql")).sort();
    for (const f of tep) {
      if (daChay.has(f)) continue;
      const sql = fs.readFileSync(path.join(thuMuc, f), "utf8");
      kiemTraMigration(f, sql);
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
    // 4. Cho vai trò sao lưu (thành viên pg_read_all_data, ví dụ "sao_luu") ĐỌC được mọi dòng qua RLS.
    //    Chạy mỗi lần để bảng mới cũng có. Chỉ SELECT, không ghi; ứng dụng (qldt_app) không thuộc vai trò này.
    await db.query("SET ROLE qldt_owner");
    await db.query(`DO $$DECLARE r record; BEGIN
      FOR r IN SELECT n.nspname, c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relrowsecurity AND n.nspname = 'qldt'
          AND NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'sao_luu_doc')
      LOOP
        EXECUTE format('CREATE POLICY sao_luu_doc ON %I.%I FOR SELECT TO pg_read_all_data USING (true)', r.nspname, r.relname);
      END LOOP; END$$`);
    await db.query("RESET ROLE");
    log("CSDL đã cập nhật xong.");
  } finally {
    await db.end();
  }
}

if (require.main === module) {
  if (!process.env.DATABASE_ADMIN_URL && !process.env.DATABASE_URL && !process.env.DATABASE_URL_UNPOOLED) {
    console.error("Thiếu DATABASE_ADMIN_URL (hoặc DATABASE_URL) trong tệp .env / biến môi trường");
    process.exit(1);
  }
  chayMigration(urlQuanTri(), matKhauApp()).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
